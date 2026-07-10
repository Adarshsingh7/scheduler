# Scheduler Replacement Checklist

This checklist compares the current local scheduler in this workspace against the scheduler surface currently used in `C:\RedTaxi\src\frontend\apps\dispatch-v2`.

Important context:
- RedTaxi `dispatch-v2` is already using an in-house scheduler built on FullCalendar, not Syncfusion directly.
- The goal for replacement is not visual similarity alone.
- The goal is preserving every dispatch behavior the page currently depends on, so swapping schedulers does not break booking flows, merge flows, search flows, or styling semantics.

## Status key

- `[x]` Done
- `[ ]` Not done

## Already done in this local scheduler

- [x] Basic day timeline view exists.
- [x] Basic agenda view exists.
- [x] All-day booking area exists above the timeline.
- [x] Event overlap lane layout exists.
- [x] Timeline alignment has been fixed so labels and rows match.
- [x] Drag offset behavior has been fixed so dragging follows the grab point.

## Required changes before RedTaxi replacement

### 1. External control surface

- [x] Make the scheduler controlled by props instead of owning `events` internally.
- [x] Make the scheduler controlled by props instead of owning `activeDate` internally.
- [x] Make the scheduler controlled by props instead of owning `viewMode` internally.
- [x] Accept external `mergeMode` instead of using only local merge state.
- [x] Accept external `draggedBookingId` state.
- [x] Add `onNavigate(nextDate)` callback support.
- [x] Add `onEventClick(booking)` callback support.
- [x] Add `onCellClick(date)` callback support.
- [x] Add `onMergeDragStart(bookingId)` callback support.
- [x] Add `onMergeDrop(targetBookingId)` callback support.

### 2. Booking data compatibility

- [x] Support RedTaxi booking DTOs directly, or add a strict adapter layer.
- [x] Support `bookingId` mapping.
- [x] Support `cellText` mapping.
- [x] Support `pickupDateTime` mapping.
- [x] Support `endTime` mapping.
- [x] Support `isAllDay` mapping.
- [x] Support `userId` for allocated bookings.
- [x] Support `suggestedUserId` for soft-allocated bookings.
- [x] Support `backgroundColorRGB`.
- [x] Support `status`.
- [x] Support `scope`.
- [x] Support `paymentStatus`.
- [x] Support `isASAP`.

### 3. Event interaction parity

- [x] Make timed bookings clickable in normal mode.
- [x] Make all-day bookings clickable in normal mode.
- [x] Open booking click path through `onEventClick`.
- [x] Support empty-slot click to create a booking at that timestamp.
- [x] Ensure click behavior works in both day and agenda/search mode.

### 4. Merge-mode parity

- [x] Replace current drag-to-reschedule merge behavior.
- [x] Support dragging one booking onto another booking.
- [x] Start merge drag with booking id payload.
- [x] Detect valid booking drop targets.
- [x] Call `onMergeDrop(targetBookingId)` on drop.
- [x] Keep dragged booking visual dimming during merge drag.
- [x] Prevent merge mode from breaking normal click behavior when disabled.

### 5. Visual parity with RedTaxi dispatch

- [x] Port driver color resolution logic.
- [x] Port fallback unallocated color `#795548`.
- [x] Port soft-allocate dot pattern background.
- [x] Port allocated stripe gradient background.
- [x] Port solid background fallback for standard bookings.
- [x] Port ASAP dashed outline styling.
- [x] Port status badge rendering.
- [x] Port status badge states: `Unallocated`.
- [x] Port status badge states: `Suggested`.
- [x] Port status badge states: `Allocated`.
- [x] Port status badge states: `Complete`.
- [x] Port card payment badge rendering.
- [x] Port payment badge color logic by `paymentStatus`.
- [x] Port light/dark text color logic.
- [x] Port merge-mode cursor and opacity rules.

### 6. View behavior parity

- [x] Make day view semantics match dispatch expectations.
- [x] Make agenda mode represent search results semantics, not only local alternate rendering.
- [x] Ensure all-day bookings appear in the top all-day region with correct interactions.
- [x] Preserve timeline behavior across full 24 hours.
- [x] Add current-time indicator behavior if required.
- [x] Match RedTaxi slot density expectations, including 30-minute slot semantics where needed.

### 7. Imperative and layout APIs

- [x] Expose scheduler ref API with `scrollTo('HH:mm')`.
- [x] Support RedTaxi initial auto-scroll behavior of now minus 2 hours.
- [ ] Recompute layout cleanly when container height changes.
- [ ] Handle mobile/browser viewport height changes without visual drift.

### 8. Redux/page integration readiness

- [x] Work correctly with rapidly refreshed booking arrays from polling.
- [x] Avoid mutating local event state in ways that fight Redux refreshes.
- [x] Preserve selected booking flow used by dispatch dialogs.
- [x] Preserve active search result flow.
- [x] Preserve date navigation flow tied to scheduler slice state.

### 9. Testing and verification

- [ ] Add tests for booking DTO mapping.
- [ ] Add tests for click callbacks.
- [ ] Add tests for cell click/create-booking callback.
- [ ] Add tests for merge drag start and merge drop.
- [ ] Add tests for all-day booking behavior.
- [ ] Add tests for visual/status logic branches.
- [ ] Add tests for imperative `scrollTo('HH:mm')`.
- [ ] Add browser verification for drag, all-day, agenda, and merge flows.

## Current blockers / notable mismatches

- [x] Current local scheduler uses a simplified event shape, not the RedTaxi booking shape.
- [x] Current local scheduler owns its own internal state instead of being dispatch-controlled.
- [x] Current local merge mode is rescheduling by vertical drag, not merging booking-to-booking.
- [x] Current local scheduler does not expose the imperative `scrollTo` API.
- [x] Current local scheduler does not preserve RedTaxi visual status logic.
- [x] Current local all-day row is static and non-interactive compared with dispatch needs.
- [ ] Resize and viewport-change behavior is not yet explicitly verified against the dispatch container.
- [ ] Automated tests for the new dispatch-compatible surface are not yet present.

## Suggested implementation order

- [x] Step 1: Convert the scheduler to a controlled component API.
- [x] Step 2: Add RedTaxi booking adapter support.
- [x] Step 3: Restore click and cell interaction callbacks.
- [x] Step 4: Replace merge logic with booking-to-booking merge drag/drop.
- [x] Step 5: Port visual/status styling logic.
- [ ] Step 6: Add `scrollTo` ref API and resize handling.
- [ ] Step 7: Add tests and verify against dispatch flows.
