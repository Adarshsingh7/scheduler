import { useMemo, useRef, useState } from 'react';
import { addMinutes, differenceInMinutes, format, startOfDay } from 'date-fns';
import '../App.css';

export type BookingEvent = {
	eventId: string;
	title: string;
	startTime: Date;
	endTime: Date;
	color: string;
	textColor: string;
	description?: string;
	location?: string;
};

type BookingSchedulerProps = {
	events: BookingEvent[];
	height?: string | number;
	timeStepMinutes?: number;
	defaultDate?: Date;
};

type LayoutEvent = BookingEvent & {
	lane: number;
	laneCount: number;
	top: number;
	height: number;
	left: number;
	width: number;
};

const dayStartHour = 0;
const dragSnapMinutes = 1;
const canvasHeight = 1440;

const minutesToTop = (minutes: number) => (minutes / (24 * 60)) * canvasHeight;
const minutesToHeight = (minutes: number) =>
	Math.max((minutes / (24 * 60)) * canvasHeight, 24);
const overlaps = (left: BookingEvent, right: BookingEvent) =>
	left.startTime < right.endTime && right.startTime < left.endTime;
const snapToStep = (minutes: number) =>
	Math.round(minutes / dragSnapMinutes) * dragSnapMinutes;

export function BookingScheduler({
	events: initialEvents,
	height = '100vh',
	timeStepMinutes = 60,
	defaultDate,
}: BookingSchedulerProps) {
	const [events, setEvents] = useState<BookingEvent[]>(initialEvents);
	const [draggingEventId, setDraggingEventId] = useState<string | null>(null);
	const [hoverMinutes, setHoverMinutes] = useState<number | null>(null);
	const [dragPreview, setDragPreview] = useState<{
		eventId: string;
		minutes: number;
	} | null>(null);
	const [activeDate, setActiveDate] = useState<Date>(() =>
		startOfDay(defaultDate ?? new Date()),
	);
	const [viewMode, setViewMode] = useState<'day' | 'agenda'>('day');
	const [searchQuery, setSearchQuery] = useState('');
	const [showAllocated, setShowAllocated] = useState(true);
	const [showCompleted, setShowCompleted] = useState(false);
	const [mergeMode, setMergeMode] = useState(false);
	const dateInputRef = useRef<HTMLInputElement | null>(null);

	const dayEvents = useMemo(
		() =>
			events.filter(
				(event) =>
					event.startTime >= activeDate &&
					event.startTime < addMinutes(activeDate, 24 * 60),
			),
		[activeDate, events],
	);
	const filteredEvents = useMemo(() => {
		const query = searchQuery.trim().toLowerCase();
		if (!query) return dayEvents;
		return dayEvents.filter((event) =>
			[event.title, event.description, event.location].some((value) =>
				value?.toLowerCase().includes(query),
			),
		);
	}, [dayEvents, searchQuery]);

	const layoutEvents = (items: BookingEvent[]): LayoutEvent[] => {
		const sorted = [...items].sort(
			(left, right) =>
				left.startTime.getTime() - right.startTime.getTime() ||
				left.endTime.getTime() - right.endTime.getTime(),
		);
		const clusters: BookingEvent[][] = [];

		for (const event of sorted) {
			const cluster = clusters.find((candidate) =>
				candidate.some((item) => overlaps(item, event)),
			);
			if (cluster) cluster.push(event);
			else clusters.push([event]);
		}

		const laidOut: LayoutEvent[] = [];
		for (const cluster of clusters) {
			const lanes: BookingEvent[][] = [];
			for (const event of cluster) {
				let laneIndex = lanes.findIndex((lane) =>
					lane.every((placed) => !overlaps(placed, event)),
				);
				if (laneIndex < 0) {
					laneIndex = lanes.length;
					lanes.push([]);
				}
				lanes[laneIndex].push(event);
			}

			const laneCount = Math.max(lanes.length, 1);
			cluster.forEach((event) => {
				const lane = lanes.findIndex((lane) => lane.includes(event));
				const startMinutes =
					(event.startTime.getHours() - dayStartHour) * 60 +
					event.startTime.getMinutes();
				const durationMinutes = Math.max(
					differenceInMinutes(event.endTime, event.startTime),
					1,
				);
				laidOut.push({
					...event,
					lane,
					laneCount,
					top: minutesToTop(startMinutes),
					height: minutesToHeight(durationMinutes),
					left: (lane / laneCount) * 100,
					width: 100 / laneCount,
				});
			});
		}

		return laidOut;
	};

	const laidOutEvents = useMemo(
		() => layoutEvents(filteredEvents),
		[filteredEvents],
	);
	const timeMarks = useMemo(
		() =>
			Array.from(
				{ length: (24 * 60) / timeStepMinutes + 1 },
				(_, index) => index * timeStepMinutes,
			),
		[timeStepMinutes],
	);

	const updateDraggedEvent = (minutes: number) => {
		if (!draggingEventId) return;
		setEvents((current) => {
			const target = current.find((event) => event.eventId === draggingEventId);
			if (!target) return current;
			const durationMinutes = differenceInMinutes(
				target.endTime,
				target.startTime,
			);
			const nextStart = addMinutes(startOfDay(activeDate), minutes);
			return current.map((event) =>
				event.eventId === draggingEventId
					? {
							...event,
							startTime: nextStart,
							endTime: addMinutes(nextStart, durationMinutes),
						}
					: event,
			);
		});
	};

	const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
		if (!draggingEventId) return;
		const rect = event.currentTarget.getBoundingClientRect();
		const ratio = Math.min(
			Math.max(
				(event.clientY - rect.top + event.currentTarget.scrollTop) /
					rect.height,
				0,
			),
			1,
		);
		const minutes = snapToStep(ratio * 24 * 60);
		setHoverMinutes(minutes);
		setDragPreview({ eventId: draggingEventId, minutes });
	};

	const handlePointerUp = () => {
		if (dragPreview) updateDraggedEvent(dragPreview.minutes);
		setDraggingEventId(null);
		setHoverMinutes(null);
		setDragPreview(null);
	};

	const openDatePicker = () => {
		const picker = dateInputRef.current;
		if (!picker) return;
		const showPicker = (
			picker as HTMLInputElement & { showPicker?: () => void }
		).showPicker;
		if (showPicker) {
			showPicker.call(picker);
			return;
		}
		picker.dispatchEvent(
			new MouseEvent('click', {
				bubbles: true,
				cancelable: true,
				view: window,
			}),
		);
	};

	return (
		<section
			className='scheduler-shell'
			aria-label='Custom time scheduler'
			style={{ height }}
		>
			<header className='scheduler-header sticky-header'>
				<div className='header-left'>
					<button
						type='button'
						className='icon-button'
						aria-label='Previous day'
						onClick={() =>
							setActiveDate((current) => addMinutes(current, -24 * 60))
						}
					>
						‹
					</button>
					<button
						type='button'
						className='icon-button'
						aria-label='Next day'
						onClick={() =>
							setActiveDate((current) => addMinutes(current, 24 * 60))
						}
					>
						›
					</button>
					<button
						type='button'
						className='date-button'
						onClick={openDatePicker}
					>
						{format(activeDate, 'MMMM d, yyyy')}
						<span className='caret'>▾</span>
					</button>
					<input
						ref={dateInputRef}
						className='hidden-date-input'
						aria-label='Choose date'
						type='date'
						value={format(activeDate, 'yyyy-MM-dd')}
						onChange={(event) => {
							const nextDate = new Date(event.target.value);
							if (!Number.isNaN(nextDate.getTime()))
								setActiveDate(startOfDay(nextDate));
						}}
					/>
				</div>
				<div className='header-controls'>
					<button
						type='button'
						className='primary-button'
					>
						CONFIRM SA
					</button>
					<div className='toggle-chip'>
						<span>SHOW ALLOCATED</span>
						<button
							type='button'
							className={showAllocated ? 'switch on' : 'switch'}
							aria-pressed={showAllocated}
							onClick={() => setShowAllocated((current) => !current)}
						>
							<span />
						</button>
					</div>
					<div className='toggle-chip'>
						<span>SHOW COMPLETED</span>
						<button
							type='button'
							className={showCompleted ? 'switch on' : 'switch'}
							aria-pressed={showCompleted}
							onClick={() => setShowCompleted((current) => !current)}
						>
							<span />
						</button>
					</div>
					<button
						type='button'
						className={mergeMode ? 'toggle-label active' : 'toggle-label'}
						aria-pressed={mergeMode}
						onClick={() => setMergeMode((current) => !current)}
					>
						MERGE MODE
					</button>
					<button
						type='button'
						className='today-button'
						onClick={() => setActiveDate(startOfDay(activeDate))}
					>
						TODAY
					</button>
					<div
						className='view-tabs'
						role='tablist'
						aria-label='View mode'
					>
						<button
							type='button'
							className={viewMode === 'day' ? 'active' : ''}
							onClick={() => setViewMode('day')}
						>
							DAY
						</button>
						<button
							type='button'
							className={viewMode === 'agenda' ? 'active' : ''}
							onClick={() => setViewMode('agenda')}
						>
							AGENDA
						</button>
					</div>
					<input
						aria-label='Search booking'
						type='search'
						placeholder='Search booking'
						value={searchQuery}
						onChange={(event) => setSearchQuery(event.target.value)}
					/>
				</div>
			</header>

			<div className='scheduler-body relative'>
				{viewMode === 'day' ? (
					<div className='scheduler-grid'>
						<aside
							className='time-axis'
							aria-hidden='true'
						>
							{timeMarks.map((minutes) => {
								const label = format(
									addMinutes(startOfDay(activeDate), minutes),
									'HH:mm',
								);
								return (
									<div
										key={minutes}
										className='time-mark'
										style={{
											height: `${canvasHeight / (timeMarks.length - 1)}px`,
										}}
									>
										<span>{label}</span>
									</div>
								);
							})}
						</aside>

						<div className='canvas-wrap'>
							<div
								className='canvas-grid'
								onPointerMove={handlePointerMove}
								onPointerUp={handlePointerUp}
							>
								{timeMarks.map((minutes) => (
									<div
										key={minutes}
										className='grid-line'
										style={{ top: `${minutesToTop(minutes)}px` }}
									/>
								))}

								{laidOutEvents.map((event) => (
									<button
										key={event.eventId}
										type='button'
										className='event-card'
										onPointerDown={(pointerEvent) => {
											pointerEvent.preventDefault();
											pointerEvent.currentTarget.setPointerCapture(
												pointerEvent.pointerId,
											);
											setDraggingEventId(event.eventId);
											setHoverMinutes(
												snapToStep(
													event.startTime.getHours() * 60 +
														event.startTime.getMinutes(),
												),
											);
											setDragPreview({
												eventId: event.eventId,
												minutes:
													event.startTime.getHours() * 60 +
													event.startTime.getMinutes(),
											});
										}}
										style={{
											top: `${dragPreview?.eventId === event.eventId ? minutesToTop(dragPreview.minutes) : event.top}px`,
											left: `${event.left}%`,
											width: `${event.width}%`,
											height: `${Math.max(event.height, 24)}px`,
											background: event.color,
											color: event.textColor,
										}}
										title={`${event.title} ${format(event.startTime, 'HH:mm')} - ${format(event.endTime, 'HH:mm')}`}
									>
										<strong>{event.title}</strong>
										{event.height >= 40 ? (
											<span>
												{format(event.startTime, 'HH:mm')} -{' '}
												{format(event.endTime, 'HH:mm')}
											</span>
										) : null}
										{event.height >= 65 && event.description ? (
											<small>{event.description}</small>
										) : null}
										{event.height >= 85 && event.location ? (
											<small>{event.location}</small>
										) : null}
									</button>
								))}

								{hoverMinutes !== null && draggingEventId
									? (() => {
											const currentDraggedEvent = events.find(
												(e) => e.eventId === draggingEventId,
											);
											const currentDraggedDuration = currentDraggedEvent
												? differenceInMinutes(
														currentDraggedEvent.endTime,
														currentDraggedEvent.startTime,
													)
												: 60;
											return (
												<div
													className='hover-band'
													style={{
														position: 'absolute',
														left: 0,
														right: 0,
														top: `${minutesToTop(hoverMinutes)}px`,
														height: `${minutesToHeight(currentDraggedDuration)}px`,
														backgroundColor: 'rgba(37, 99, 235, 0.15)',
														borderTop: '2px dashed #2563eb',
														borderBottom: '2px dashed #2563eb',
														zIndex: 9999,
														pointerEvents: 'none',
														boxSizing: 'border-box',
													}}
												>
													<span
														style={{
															position: 'absolute',
															left: '8px',
															top: '4px',
															color: '#2563eb',
															backgroundColor: 'rgba(255, 255, 255, 0.95)',
															fontSize: '0.75rem',
															fontWeight: 600,
															padding: '2px 6px',
															borderRadius: '4px',
															boxShadow: '0 2px 4px rgba(0, 0, 0, 0.15)',
															zIndex: 10000,
														}}
													>
														{format(
															addMinutes(startOfDay(activeDate), hoverMinutes),
															'HH:mm',
														)}{' '}
														-{' '}
														{format(
															addMinutes(
																startOfDay(activeDate),
																hoverMinutes + currentDraggedDuration,
															),
															'HH:mm',
														)}
													</span>
												</div>
											);
										})()
									: null}
							</div>
						</div>
					</div>
				) : (
					<div className='agenda-view'>
						{filteredEvents.length ? (
							filteredEvents.map((event) => (
								<article
									key={event.eventId}
									className='agenda-card'
									style={{
										backgroundColor: event.color,
										color: event.textColor,
										border: 'none',
									}}
								>
									<strong>{event.title}</strong>
									<span>
										{format(event.startTime, 'PP')} ·{' '}
										{format(event.startTime, 'HH:mm')} -{' '}
										{format(event.endTime, 'HH:mm')}
									</span>
									{event.description ? (
										<small style={{ opacity: 0.9 }}>{event.description}</small>
									) : null}
									{event.location ? (
										<small style={{ opacity: 0.9 }}>{event.location}</small>
									) : null}
								</article>
							))
						) : (
							<div className='empty-state'>No bookings found for this day.</div>
						)}
					</div>
				)}
			</div>
		</section>
	);
}
