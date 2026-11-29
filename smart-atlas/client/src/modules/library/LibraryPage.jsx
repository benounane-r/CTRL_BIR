import { useState, useEffect, useMemo, useCallback, useRef, Fragment } from 'react'
import { Html5QrcodeScanner } from 'html5-qrcode'
import API_URL from '../../config/api.js'
import './library.css'
import './library-interactive.css' // new: interactive floor plan styles (loads after library.css)
import './library-fonts.css'

/* ---------- Config ---------- */
const BREAK_OPTIONS = [5, 10, 15, 20, 30]
const QR_TEXT = 'SMART_ATLAS_LIBRARY'
const PENDING_MINUTES = 5 // keep in sync with the backend
const SEATS_PER_ROW = 9 // top row 1-9, bottom row 10-18 (seat ids unchanged)
const STEPS = ['Seat', 'Time', 'Confirm', 'QR Code', 'Complete']
const TIME_SLOTS = ['14:00', '15:00', '16:00']

const WINGS = [
  { id: 'left', label: 'LEFT SIDE', tables: [1, 2, 3, 4, 5, 6] },
  { id: 'right', label: 'RIGHT SIDE', tables: [7, 8, 9, 10, 11, 12] }
]
const ALL_TABLES = WINGS.flatMap((w) => w.tables)

// Demo data (replace with backend data when available)
const STATIC_OCCUPIED = new Set([
  'T1-S3', 'T1-S12', 'T3-S7', 'T5-S15',
  'T7-S4', 'T8-S10', 'T10-S2', 'T12-S17'
])

const ROOM_BOOKINGS = {
  1: { '14:00': 4, '15:00': 0, '16:00': 2 },
  2: { '14:00': 6, '15:00': 0, '16:00': 0 }
}

const seatIdsOf = (table) =>
  Array.from({ length: SEATS_PER_ROW * 2 }, (_, i) => `T${table}-S${i + 1}`)

/* ---------- API helper ---------- */
async function request(path, options, fallbackMessage) {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, options)
  } catch {
    throw new Error('Server connection failed!')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.success === false) {
    throw new Error(data.message || fallbackMessage)
  }
  return data
}

const jsonPost = (body, method = 'POST') => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
})

/* ---------- Scroll helper ---------- */
// Finds whichever element actually scrolls (window, body, or an app container)
function getScrollParent(node) {
  let parent = node.parentElement
  while (parent) {
    const { overflowY } = getComputedStyle(parent)
    if (/(auto|scroll|overlay)/.test(overflowY) && parent.scrollHeight > parent.clientHeight) {
      return parent
    }
    parent = parent.parentElement
  }
  return null // fall back to window
}

function scrollToElement(element, offset = 20) {
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  const scroller = getScrollParent(element)

  if (scroller) {
    const top =
      scroller.scrollTop +
      element.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top -
      offset
    scroller.scrollTo({ top, behavior })
  } else {
    const top = element.getBoundingClientRect().top + window.scrollY - offset
    window.scrollTo({ top, behavior })
  }
}

/* ---------- Components ---------- */
function Seat({ id, number, tableNumber, state, selected, onSelect, onHover }) {
  const stateClass = state === 'break' ? 'on-break' : state
  return (
    <button
      type="button"
      className={`seat ${stateClass}${selected ? ' selected' : ''}`}
      disabled={state !== 'available'}
      aria-pressed={selected}
      aria-label={`Table ${tableNumber}, seat ${number}, ${state}`}
      onClick={() => onSelect(id)}
      onMouseEnter={() => onHover?.(id)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(id)}
      onBlur={() => onHover?.(null)}
    >
      {number}
    </button>
  )
}

/* Overview: one compact tile per table with a live mini seat map */
function TableTile({ tableNumber, getSeatState, selectedSeat, onOpen }) {
  const ids = seatIdsOf(tableNumber)
  const free = ids.filter((id) => getSeatState(id) === 'available').length
  const ratio = free / ids.length
  const level = ratio > 0.5 ? 'high' : ratio > 0.2 ? 'mid' : 'low'
  const hasSelection = selectedSeat && ids.includes(selectedSeat)

  return (
    <button
      type="button"
      className={`tile tile-${level}${hasSelection ? ' tile-has-selection' : ''}`}
      aria-label={`Table ${tableNumber}, ${free} of ${ids.length} seats free`}
      onClick={() => onOpen(tableNumber)}
    >
      <span className="tile-title">TABLE {String(tableNumber).padStart(2, '0')}</span>
      <span className="tile-dots" aria-hidden="true">
        {ids.map((id) => {
          const state = getSeatState(id)
          return (
            <i
              key={id}
              className={`mini ${state === 'break' ? 'on-break' : state}${
                selectedSeat === id ? ' selected' : ''
              }`}
            />
          )
        })}
      </span>
      <span className="tile-meta">
        <b>{free}</b> free
        <span className="tile-bar"><span style={{ width: `${ratio * 100}%` }} /></span>
      </span>
    </button>
  )
}

/* Detail: one table with large seats */
function TableDetail({ tableNumber, getSeatState, selectedSeat, onSelect, onBack, onStep }) {
  const [hovered, setHovered] = useState(null)

  const renderRow = (from) => (
    <div className="seat-row">
      {Array.from({ length: SEATS_PER_ROW }, (_, i) => {
        const number = from + i
        const id = `T${tableNumber}-S${number}`
        return (
          <Seat
            key={id}
            id={id}
            number={number}
            tableNumber={tableNumber}
            state={getSeatState(id)}
            selected={selectedSeat === id}
            onSelect={onSelect}
            onHover={setHovered}
          />
        )
      })}
    </div>
  )

  const hint = hovered
    ? `Seat ${hovered.split('-S')[1]} · ${getSeatState(hovered) === 'break' ? 'on break' : getSeatState(hovered)}`
    : 'Hover or tap a seat'

  return (
    <div className="detail" key={tableNumber}>
      <div className="detail-bar">
        <button type="button" className="ghost-button" onClick={onBack}>← All tables</button>
        <div className="detail-nav">
          <button type="button" className="icon-button" aria-label="Previous table" onClick={() => onStep(-1)}>‹</button>
          <strong>Table {tableNumber}</strong>
          <button type="button" className="icon-button" aria-label="Next table" onClick={() => onStep(1)}>›</button>
        </div>
      </div>

      <div className="detail-table table-group">
        {renderRow(1)}
        <div className="study-table"><span>TABLE {tableNumber}</span></div>
        {renderRow(SEATS_PER_ROW + 1)}
      </div>

      <p className="detail-hint" aria-live="polite">{hint}</p>
    </div>
  )
}

function GroupRoom({ number, people, time, selected, onSelect }) {
  const taken = people > 0
  return (
    <button
      type="button"
      className={`group-room ${taken ? 'room-occupied' : 'room-available'}${selected ? ' room-selected' : ''}`}
      disabled={taken}
      onClick={() => onSelect(number)}
    >
      <h3>GROUP ROOM 0{number}</h3>
      <div className="room-capacity">{people}/6 PEOPLE</div>
      <span className="room-status">{taken ? 'Reserved' : 'Available'}</span>
      <small>{taken ? `${time} · ${people} people` : `${time} · Free`}</small>
    </button>
  )
}

/* ---------- Page ---------- */
export default function LibraryPage() {
  const [selectedFloor, setSelectedFloor] = useState(1)
  const [focusedTable, setFocusedTable] = useState(null)
  const [selectedSeat, setSelectedSeat] = useState(null)
  const [selectedRoom, setSelectedRoom] = useState(null)
  const [selectedTime, setSelectedTime] = useState('14:00')
  const [startTime, setStartTime] = useState('10:00')
  const [endTime, setEndTime] = useState('12:00')
  const [step, setStep] = useState(1)
  const [reservations, setReservations] = useState([])
  const [breakMinutes, setBreakMinutes] = useState(15)
  const [now, setNow] = useState(Date.now())
  const [notice, setNotice] = useState('')
  const flowRef = useRef(null)
  const [reservationId, setReservationId] = useState(null) // pending hold waiting for the QR scan
  const verifyingRef = useRef(false)
  const [completed, setCompleted] = useState(null)
  const [scrollTick, setScrollTick] = useState(0)

  const today = new Date().toLocaleDateString('tr-TR')

  const notify = useCallback((message) => {
    setNotice(message)
    setTimeout(() => setNotice(''), 4000)
  }, [])

  /* --- data --- */
  const fetchReservations = useCallback(async () => {
    try {
      const data = await request('/reservations', undefined, 'Reservation request failed')
      if (Array.isArray(data)) setReservations(data)
    } catch (error) {
      console.error('Reservation update error:', error)
    }
  }, [])

  useEffect(() => {
    fetchReservations()
    const interval = setInterval(fetchReservations, 2000)
    return () => clearInterval(interval)
  }, [fetchReservations])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Unverified (pending) reservations only hold the seat; they are not shown as active
  const activeReservations = useMemo(() => reservations.filter((r) => r.verified), [reservations])

  const reservationBySeat = useMemo(() => {
    const map = new Map()
    reservations.forEach((r) => {
      if (r.date === today) map.set(r.seatId, r)
    })
    return map
  }, [reservations, today])

  const getSeatState = useCallback(
    (seatId) => {
      const reservation = reservationBySeat.get(seatId)
      if (reservation?.onBreak) return 'break'
      if (reservation || STATIC_OCCUPIED.has(seatId)) return 'occupied'
      return 'available'
    },
    [reservationBySeat]
  )

  const totalFree = useMemo(
    () => ALL_TABLES.flatMap(seatIdsOf).filter((id) => getSeatState(id) === 'available').length,
    [getSeatState]
  )

  /* --- keyboard: Esc = overview, ←/→ = previous/next table --- */
  useEffect(() => {
    function onKey(e) {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.key === 'Escape') setFocusedTable(null)
      if (focusedTable === null) return
      if (e.key === 'ArrowLeft') stepTable(-1)
      if (e.key === 'ArrowRight') stepTable(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedTable])

  /* --- scroll to the reservation panel after Continue --- */
  useEffect(() => {
    if (!scrollTick || !flowRef.current) return
    const id = setTimeout(() => scrollToElement(flowRef.current), 60)
    return () => clearTimeout(id)
  }, [scrollTick])

  /* --- QR scanner --- */
  useEffect(() => {
    if (step !== 4) return

    const scanner = new Html5QrcodeScanner(
      'qr-reader',
      { fps: 10, qrbox: { width: 250, height: 250 } },
      false
    )

    scanner.render(
      (decodedText) => {
        verifyQRCode(decodedText)
      },
      () => {}
    )

    return () => {
      scanner.clear().catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  /* --- actions --- */
  function selectSeat(id) {
    setSelectedSeat(id)
    setSelectedRoom(null)
  }

  function continueToTime() {
    setStep(2)
    setScrollTick((t) => t + 1) // the effect below scrolls once step 2 is rendered
  }

  function selectRoom(number) {
    setSelectedRoom(number)
    setSelectedSeat(null)
  }

  function stepTable(direction) {
    setFocusedTable((current) => {
      if (current === null) return current
      const index = ALL_TABLES.indexOf(current)
      return ALL_TABLES[(index + direction + ALL_TABLES.length) % ALL_TABLES.length]
    })
  }

  function findSeatForMe() {
    let best = null
    ALL_TABLES.forEach((table) => {
      const free = seatIdsOf(table).filter((id) => getSeatState(id) === 'available')
      if (free.length && (!best || free.length > best.free.length)) best = { table, free }
    })
    if (!best) return notify('No seats are available right now.')
    setFocusedTable(best.table)
    selectSeat(best.free[0])
  }

  function changeFloor(floor) {
    setSelectedFloor(floor)
    setFocusedTable(null)
    setSelectedSeat(null)
    setSelectedRoom(null)
  }

  function hasConflict(seatId, start, end) {
    return reservations.some(
      (r) =>
        r.seatId === seatId &&
        r.date === today &&
        start < r.endTime &&
        end > r.startTime
    )
  }

  function goToConfirm() {
    if (startTime >= endTime) return notify('End time must be after start time.')
    if (hasConflict(selectedSeat, startTime, endTime)) {
      return notify('This seat is already reserved during this time.')
    }
    setStep(3)
  }

  // Step 3: the backend creates a PENDING reservation (holds the seat, unverified)
  async function confirmReservation() {
    try {
      const data = await request(
        '/reservations',
        jsonPost({ seatId: selectedSeat, date: today, startTime, endTime }),
        'Reservation failed!'
      )
      setReservationId(data.reservation.id)
      setStep(4)
      await fetchReservations()
    } catch (error) {
      notify(error.message)
    }
  }

  // Leaving the QR step releases the held seat right away
  async function cancelHold() {
    if (reservationId) {
      await request(`/reservations/${reservationId}`, { method: 'DELETE' }, '').catch(() => {})
      setReservationId(null)
      await fetchReservations()
    }
    setStep(3)
  }

  // A valid QR scan turns the pending hold into a real (verified) reservation
  async function verifyQRCode(decodedText) {
    if (verifyingRef.current) return
    verifyingRef.current = true

    try {
      if (decodedText !== QR_TEXT) {
        notify('Invalid library QR code!')
        await new Promise((resolve) => setTimeout(resolve, 2000)) // cooldown, avoids toast spam
        return
      }

      const data = await request(
        '/verify-qr',
        jsonPost({ reservationId, qrText: decodedText }),
        'QR verification failed!'
      )

      setCompleted(data.reservation)
      setReservationId(null)
      setStep(5)
      await fetchReservations()
    } catch (error) {
      if (error.message === 'Invalid reservation') {
        notify(`Your seat hold expired (${PENDING_MINUTES} min). Please reserve again.`)
        resetFlow()
      } else {
        notify(error.message)
      }
    } finally {
      verifyingRef.current = false
    }
  }

  async function toggleBreak(id, onBreak) {
    try {
      await request(
        `/reservations/${id}/break`,
        jsonPost({ start: !onBreak, minutes: breakMinutes }),
        'Break action failed!'
      )
      await fetchReservations()
    } catch (error) {
      notify(error.message)
    }
  }

  async function checkOut(id) {
    try {
      await request(`/reservations/${id}`, { method: 'DELETE' }, 'Exit failed!')
      await fetchReservations()
    } catch (error) {
      notify(error.message)
    }
  }

  function resetFlow() {
    setSelectedSeat(null)
    setReservationId(null)
    setCompleted(null)
    setStartTime('10:00')
    setEndTime('12:00')
    setStep(1)
  }

  function formatRemaining(endsAt) {
    const total = Math.max(0, Math.ceil((endsAt - now) / 1000))
    const mm = String(Math.floor(total / 60)).padStart(2, '0')
    const ss = String(total % 60).padStart(2, '0')
    return `${mm}:${ss}`
  }

  /* --- render --- */
  return (
    <div className="library-module">
      {notice && <div className="lib-toast" role="status">{notice}</div>}

      <main className="main-content" id="library">
        <div className="page-heading">
          <div>
            <span className="eyebrow">CAMPUS FACILITIES</span>
            <h2>Library</h2>
            <p>Choose your study seat or group room</p>
          </div>

          <div className="floor-selector">
            {[1, 2].map((floor) => (
              <button
                key={floor}
                className={selectedFloor === floor ? 'floor-active' : ''}
                onClick={() => changeFloor(floor)}
              >
                Floor {floor}
              </button>
            ))}
          </div>
        </div>

        {selectedFloor === 1 ? (
          <>
            <div className="legend">
              <span><i className="dot available-dot" /> Available</span>
              <span><i className="dot occupied-dot" /> Occupied</span>
              <span><i className="dot on-break-dot" /> On break</span>
              <span><i className="dot selected-dot" /> Selected</span>
            </div>

            {/* Interactive floor plan */}
            <div className="library-map">
              <div className="map-label">LIBRARY FLOOR PLAN</div>

              <div className="map-toolbar">
                <p>
                  <strong>{totalFree}</strong> seats free ·{' '}
                  {focusedTable === null ? 'tap a table to see its seats' : 'pick a seat'}
                </p>
                <button type="button" className="reserve-button" onClick={findSeatForMe}>
                  Find me a seat
                </button>
              </div>

              {focusedTable === null ? (
                <div className="plan-wings">
                  {WINGS.map((w, i) => (
                    <Fragment key={w.id}>
                      {i === 1 && (
                        <div className="central-aisle"><span>WALKWAY</span></div>
                      )}
                      <section className="wing">
                        <h3>{w.label}</h3>
                        <div className="plan-tables">
                          {w.tables.map((tableNumber) => (
                            <TableTile
                              key={tableNumber}
                              tableNumber={tableNumber}
                              getSeatState={getSeatState}
                              selectedSeat={selectedSeat}
                              onOpen={setFocusedTable}
                            />
                          ))}
                        </div>
                      </section>
                    </Fragment>
                  ))}
                </div>
              ) : (
                <TableDetail
                  tableNumber={focusedTable}
                  getSeatState={getSeatState}
                  selectedSeat={selectedSeat}
                  onSelect={selectSeat}
                  onBack={() => setFocusedTable(null)}
                  onStep={stepTable}
                />
              )}

              <div className="map-footer">MAIN LIBRARY · FLOOR 1</div>

              {selectedSeat && step === 1 && (
                <div className="lib-selection-bar">
                  <span>Selected <strong>{selectedSeat}</strong></span>
                  <div>
                    <button type="button" className="ghost-button on-dark" onClick={() => setSelectedSeat(null)}>
                      Clear
                    </button>
                    <button type="button" className="reserve-button" onClick={continueToTime}>
                      Continue
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Group rooms */}
            <section className="group-rooms-section">
              <div className="rooms-heading">
                <div>
                  <span className="eyebrow">GROUP STUDY AREA</span>
                  <h2>Group Study Rooms</h2>
                  <p>Two separate rooms · Maximum 6 people per room</p>
                </div>

                <div className="time-selector">
                  <label htmlFor="room-time">Select time</label>
                  <select
                    id="room-time"
                    value={selectedTime}
                    onChange={(e) => {
                      setSelectedTime(e.target.value)
                      setSelectedRoom(null)
                    }}
                  >
                    {TIME_SLOTS.map((slot, i) => (
                      <option key={slot} value={slot}>
                        {slot} - {TIME_SLOTS[i + 1] ?? '17:00'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="group-rooms">
                <GroupRoom
                  number={1}
                  people={ROOM_BOOKINGS[1][selectedTime] ?? 0}
                  time={selectedTime}
                  selected={selectedRoom === 1}
                  onSelect={selectRoom}
                />
                <div className="room-distance">
                  <span>100 m</span>
                  <small>Walkway</small>
                </div>
                <GroupRoom
                  number={2}
                  people={ROOM_BOOKINGS[2][selectedTime] ?? 0}
                  time={selectedTime}
                  selected={selectedRoom === 2}
                  onSelect={selectRoom}
                />
              </div>
            </section>

            {/* Reservation flow */}
            <div className="selection-panel reservation-container" ref={flowRef}>
              <div className="reservation-progress">
                {STEPS.map((label, index) => (
                  <div
                    key={label}
                    className={`progress-step ${step >= index + 1 ? 'step-active' : ''}`}
                  >
                    <span>{index + 1}</span>
                    <small>{label}</small>
                  </div>
                ))}
              </div>

              {step === 1 && (
                <div className="reservation-content">
                  <h3>Seat Selection</h3>
                  {selectedSeat ? (
                    <>
                      <p>Selected seat: <strong>{selectedSeat}</strong></p>
                      <p>Reservation date: {today}</p>
                      <button className="reserve-button" onClick={continueToTime}>Continue</button>
                    </>
                  ) : (
                    <p>Please select an available seat from the library map.</p>
                  )}
                </div>
              )}

              {step === 2 && (
                <div className="reservation-content">
                  <h3>Select Date &amp; Time</h3>
                  <p>Seat: {selectedSeat}</p>
                  <p>Date: {today}</p>

                  <div className="reservation-times">
                    <div>
                      <label>Start time</label>
                      <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                    </div>
                    <div>
                      <label>End time</label>
                      <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                    </div>
                  </div>

                  <button className="reserve-button" onClick={goToConfirm}>Continue</button>
                </div>
              )}

              {step === 3 && (
                <div className="reservation-content">
                  <h3>Confirm Reservation</h3>
                  <div className="reservation-summary">
                    <p>Seat: {selectedSeat}</p>
                    <p>Date: {today}</p>
                    <p>Time: {startTime} - {endTime}</p>
                  </div>
                  <button className="reserve-button" onClick={confirmReservation}>
                    Confirm &amp; scan QR
                  </button>
                </div>
              )}

              {step === 4 && (
                <div className="reservation-content">
                  <h3>QR Code Verification</h3>
                  <p>Scan the QR code at the library within {PENDING_MINUTES} minutes. Your seat is only held until then and becomes a reservation after a successful scan.</p>
                  <div id="qr-reader" />
                  <button type="button" className="ghost-button" onClick={cancelHold}>
                    ← Back
                  </button>
                </div>
              )}

              {step === 5 && (
                <div className="reservation-content">
                  <h3>Reservation Completed</h3>
                  <div className="success-icon">✓</div>
                  <h2>Confirmed</h2>
                  <p>Your seat has been successfully reserved.</p>
                  <div className="reservation-summary">
                    <p>Seat: {completed?.seatId ?? selectedSeat}</p>
                    <p>Date: {completed?.date ?? today}</p>
                    <p>Time: {completed?.startTime ?? startTime} - {completed?.endTime ?? endTime}</p>
                  </div>
                  <button className="reserve-button" onClick={resetFlow}>New Reservation</button>
                </div>
              )}
            </div>

            {/* Active reservations */}
            <div className="selection-panel res-panel">
              <div className="res-panel-inner">
                <h3>Active Reservations</h3>

                {activeReservations.length === 0 ? (
                  <p>No active reservations.</p>
                ) : (
                  <ul className="res-list">
                    {activeReservations.map((r) => (
                      <li key={r.id} className="res-item">
                        <div className="res-info">
                          <strong>{r.seatId}</strong>
                          <span>{r.startTime} - {r.endTime}</span>
                          {r.onBreak && (
                            <span className="res-badge">
                              On break · {formatRemaining(r.breakEndsAt)} left
                            </span>
                          )}
                        </div>

                        <div className="res-actions">
                          {!r.onBreak && (
                            <select
                              aria-label="Break length"
                              value={breakMinutes}
                              onChange={(e) => setBreakMinutes(Number(e.target.value))}
                            >
                              {BREAK_OPTIONS.map((m) => (
                                <option key={m} value={m}>{m} min</option>
                              ))}
                            </select>
                          )}
                          <button className="reserve-button" onClick={() => toggleBreak(r.id, r.onBreak)}>
                            {r.onBreak ? 'End the break' : 'Give break'}
                          </button>
                          <button className="reserve-button danger" onClick={() => checkOut(r.id)}>
                            Exit
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="coming-soon">
            <h2>Floor 2</h2>
            <p>Upper gallery layout will be added soon.</p>
            <span>Open central area · Perimeter seating</span>
          </div>
        )}
      </main>
    </div>
  )
}
