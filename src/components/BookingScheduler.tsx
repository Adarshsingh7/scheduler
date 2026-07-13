import {
	forwardRef,
	useImperativeHandle,
	useMemo,
	useRef,
	useState,
} from 'react';
import type { DragEvent as ReactDragEvent, PointerEvent as ReactPointerEvent } from 'react';
import { addMinutes, differenceInMinutes, format, isSameDay, startOfDay } from 'date-fns';

type SchedulerView = 'Day' | 'Agenda';
type DriverDataItem = {
	id: number | string;
	fullName?: string;
	colorRGB: string;
};

export type BookingEvent = {
	eventId?: string;
	title?: string;
	startTime?: Date;
	endTime?: Date;
	color?: string;
	textColor?: string;
	allDay?: boolean;
	description?: string;
	location?: string;
	bookingId?: number | string;
	cellText?: string;
	pickupDateTime?: Date | string;
	isAllDay?: boolean;
	userId?: number | string | null;
	suggestedUserId?: number | string | null;
	backgroundColorRGB?: string;
	status?: number;
	scope?: number;
	paymentStatus?: number;
	isASAP?: boolean;
};

type BookingSchedulerProps = {
	events: BookingEvent[];
	height?: string | number;
	timeStepMinutes?: number;
	defaultDate?: Date;
	selectedDate?: Date | string;
	currentView?: SchedulerView;
	mergeMode?: boolean;
	draggedBookingId?: string | number | null;
	driverData?: DriverDataItem[];
	showSearch?: boolean;
	showMergeToggle?: boolean;
	showViewToggle?: boolean;
	onNavigate?: (nextDate: Date) => void;
	onEventClick?: (booking: BookingEvent) => void;
	onCellClick?: (date: Date) => void;
	onMergeModeChange?: (mergeMode: boolean) => void;
	onMergeDragStart?: (bookingId: string) => void;
	onMergeDrop?: (targetBookingId: string) => void;
};

export type BookingSchedulerHandle = {
	scrollTo: (time: string) => void;
};

type NormalizedEvent = BookingEvent & {
	eventId: string;
	title: string;
	startTime: Date;
	endTime: Date;
	allDay: boolean;
	color: string;
	textColor: string;
	originalBooking: BookingEvent;
};

type LayoutEvent = NormalizedEvent & {
	lane: number;
	laneCount: number;
	top: number;
	height: number;
	left: number;
	width: number;
};

const dayStartHour = 0;
const dragSnapMinutes = 1;
const dayMinutes = 24 * 60;
const canvasMinutes = 23 * 60;
const timelineScale = 1.45;
const canvasHeight = canvasMinutes * timelineScale;
const bookingLaneGapPx = 0.5;
const bookingVerticalGapPx = 0.5;
const defaultDriverColor = '#795548';

const minutesToTop = (minutes: number) => (minutes / canvasMinutes) * canvasHeight;
const minutesToHeight = (minutes: number) =>
	Math.max((minutes / canvasMinutes) * canvasHeight, 24);
const overlaps = (left: NormalizedEvent, right: NormalizedEvent) =>
	left.startTime < right.endTime && right.startTime < left.endTime;
const snapToStep = (minutes: number) =>
	Math.round(minutes / dragSnapMinutes) * dragSnapMinutes;

const shellClass =
	'flex h-screen min-h-0 w-full flex-col overflow-hidden rounded-sm border border-zinc-200/80 bg-white/90 text-zinc-950 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_40px_rgba(15,23,42,0.08)] backdrop-blur-md transition-colors dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100';
const stickyHeaderClass =
	'sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-zinc-200 bg-white/95 px-4 py-2.5 shadow-[0_1px_0_rgba(15,23,42,0.03)] backdrop-blur-md max-lg:flex-col max-lg:items-stretch dark:border-zinc-800 dark:bg-zinc-950/95';
const headerLeftClass =
	'flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50/80 p-1 shadow-inner shadow-zinc-200/50 dark:border-zinc-800 dark:bg-zinc-900/80 dark:shadow-none';
const headerControlsClass = 'flex flex-wrap items-center justify-end gap-2 max-lg:w-full max-lg:justify-start';
const iconButtonClass =
	'inline-flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none text-zinc-500 transition-colors hover:bg-white hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/10 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50 dark:focus-visible:ring-zinc-100/20';
const dateButtonClass =
	'inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold text-zinc-950 shadow-sm ring-1 ring-zinc-200 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/10 dark:bg-zinc-800 dark:text-zinc-50 dark:ring-zinc-700 dark:hover:bg-zinc-700 dark:focus-visible:ring-zinc-100/20';
const linkButtonClass =
	'inline-flex h-8 items-center justify-center rounded-lg px-3 text-xs font-semibold text-zinc-500 transition-colors hover:bg-white hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/10 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50 dark:focus-visible:ring-zinc-100/20';
const linkButtonActiveClass = 'bg-white text-zinc-950 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-50 dark:ring-zinc-700';
const filterGroupClass =
	'inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50/80 p-1 shadow-inner shadow-zinc-200/50 dark:border-zinc-800 dark:bg-zinc-900/80 dark:shadow-none';
const mergeControlClass =
	'inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900';
const mergeLabelClass = 'text-xs font-semibold text-zinc-600 dark:text-zinc-300';
const mergeSwitchClass =
	'inline-flex h-5 w-9 items-center rounded-full border border-zinc-200 bg-zinc-200 p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-700 dark:focus-visible:ring-zinc-100/20';
const mergeSwitchKnobClass =
	'h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform';
const themeControlClass =
	'inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900';
const themeLabelClass = 'text-xs font-semibold text-zinc-600 dark:text-zinc-300';
const searchInputClass =
	'h-9 min-w-[220px] rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-900 shadow-sm placeholder:text-zinc-400 focus:border-zinc-300 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 max-lg:w-full dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-700 dark:focus:ring-zinc-100/20';
const schedulerBodyClass = 'relative flex-1 min-h-0 overflow-auto';
const schedulerGridClass = 'grid min-h-0 grid-cols-[88px_1fr] max-lg:grid-cols-[64px_1fr]';
const allDayLabelClass =
	'flex items-center justify-end border-r border-b border-zinc-200 bg-zinc-50/95 px-2.5 text-[0.78rem] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-400';
const allDayLaneClass = 'border-b border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950';
const allDayStackClass = 'grid gap-1.5';
const timeAxisClass = 'relative border-r border-zinc-200 bg-zinc-50/95 dark:border-zinc-800 dark:bg-zinc-900/95';
const timeMarkClass =
	'absolute right-0 box-border flex -translate-y-1/2 items-center justify-end pr-2.5 text-[0.78rem] text-zinc-500 dark:text-zinc-400';
const canvasWrapClass = 'relative overflow-hidden bg-white dark:bg-zinc-950';
const canvasGridClass = 'relative w-full overflow-hidden';
const gridLineClass = 'absolute left-0 right-0 h-px bg-zinc-200 dark:bg-zinc-800';
const eventCardClass =
	'absolute box-border flex min-w-0 flex-col items-start overflow-hidden rounded-xl border-0 px-2 py-1.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.08),0_8px_24px_rgba(15,23,42,0.08)]';
const allDayCardClass =
	'flex h-7 w-full items-center overflow-hidden rounded-lg px-2.5 text-left text-[0.78rem] font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.06)]';
const eventTitleClass =
	'block min-w-0 whitespace-normal break-words text-[0.85rem] font-semibold leading-tight';
const eventMetaClass =
	'block overflow-hidden text-ellipsis whitespace-nowrap text-[0.72rem] leading-none opacity-90';
const hoverBandClass =
	'pointer-events-none absolute left-0 right-0 z-[1000] h-px bg-zinc-900/20';
const hoverLabelClass =
	'absolute left-2 -translate-y-1/2 rounded bg-white/95 px-1.5 py-0.5 text-[0.75rem] font-semibold text-zinc-900 shadow-md dark:bg-zinc-900/95 dark:text-zinc-100';
const nowIndicatorClass =
	'pointer-events-none absolute left-0 right-0 z-[900] h-px bg-red-500 shadow-[0_0_0_1px_rgba(239,68,68,0.16),0_0_14px_rgba(239,68,68,0.75)] animate-[currentTimeGlow_2.8s_ease-in-out_infinite]';
const agendaViewClass = 'grid min-h-0 content-start gap-3 p-4';
const agendaCardClass = 'grid gap-1.5 rounded-xl p-3 shadow-sm';
const emptyStateClass = 'p-6 text-zinc-500 dark:text-zinc-400';
const statusBadgeBaseStyle = 'absolute bottom-[2px] right-1 rounded px-[5px] py-px text-[8px] font-medium leading-tight';
const cardBadgeBaseStyle = 'inline rounded-full border px-1.5 py-0.5 text-[11px] font-bold';

const isLightColor = (color: string) => {
	if (!color) return true;
	const normalized = color.trim().toLowerCase();
	if (normalized === 'red' || normalized === 'green' || normalized === 'orange') {
		return normalized === 'orange';
	}
	const hexMatch = normalized.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
	if (!hexMatch) return false;
	let hex = hexMatch[1];
	if (hex.length === 3) {
		hex = hex
			.split('')
			.map((value) => value + value)
			.join('');
	}
	const red = Number.parseInt(hex.slice(0, 2), 16);
	const green = Number.parseInt(hex.slice(2, 4), 16);
	const blue = Number.parseInt(hex.slice(4, 6), 16);
	const brightness = (red * 299 + green * 587 + blue * 114) / 1000;
	return brightness >= 155;
};

const asDate = (value: Date | string | undefined, fallback: Date) => {
	if (value instanceof Date) return value;
	if (typeof value === 'string') {
		const nextDate = new Date(value);
		if (!Number.isNaN(nextDate.getTime())) return nextDate;
	}
	return fallback;
};

const getBookingId = (booking: BookingEvent) =>
	String(booking.eventId ?? booking.bookingId ?? '');

const resolveDriverColor = (
	booking: BookingEvent,
	driverData: DriverDataItem[] = [],
) => {
	if (booking.color) return booking.color;
	let driverColor = defaultDriverColor;
	if (booking.suggestedUserId && !booking.userId) {
		const suggestedDriver = driverData.find(
			(driver) => String(driver.id) === String(booking.suggestedUserId),
		);
		if (suggestedDriver) driverColor = suggestedDriver.colorRGB;
	} else if (booking.userId && booking.backgroundColorRGB) {
		driverColor = booking.backgroundColorRGB;
	} else if (booking.backgroundColorRGB) {
		driverColor = booking.backgroundColorRGB;
	}
	return driverColor;
};

const computeStatusBadge = (booking: BookingEvent) => {
	if (!booking.userId && !booking.suggestedUserId) {
		return { text: 'Unallocated', background: '#f73333', color: '#fff' };
	}
	if (booking.suggestedUserId && !booking.userId) {
		return { text: 'Suggested', background: 'rgba(0,0,0,0.4)', color: '#fff' };
	}
	if (booking.userId && booking.status === 1) {
		return { text: 'Allocated', background: 'rgba(0,0,0,0.3)', color: '#fff' };
	}
	if (booking.userId) {
		return { text: 'Complete', background: 'rgba(0,0,0,0.25)', color: '#fff' };
	}
	return null;
};

const computeCardBadge = (booking: BookingEvent) => {
	if (booking.scope !== 4) return null;
	const badgeColor =
		booking.paymentStatus === 0
			? 'red'
			: booking.paymentStatus === 2
				? 'green'
				: booking.paymentStatus === 3
					? 'orange'
					: '';
	return {
		text: 'Card',
		background: badgeColor,
		color: isLightColor(badgeColor) ? 'black' : 'white',
		border: isLightColor(badgeColor) ? 'black' : 'white',
	};
};

const normalizeEvent = (
	booking: BookingEvent,
	driverData: DriverDataItem[] = [],
): NormalizedEvent | null => {
	const eventId = getBookingId(booking);
	if (!eventId) return null;
	const startTime = booking.startTime ?? asDate(booking.pickupDateTime, new Date());
	if (Number.isNaN(startTime.getTime())) return null;
	const rawEnd = booking.endTime ?? booking.endTime ?? booking.pickupDateTime;
	const endTime = rawEnd instanceof Date ? rawEnd : asDate(rawEnd, startTime);
	const color = resolveDriverColor(booking, driverData);
	const textColor = booking.textColor ?? (isLightColor(color) ? 'black' : 'white');
	return {
		...booking,
		eventId,
		title: booking.title ?? booking.cellText ?? '',
		startTime,
		endTime,
		allDay: Boolean(booking.allDay ?? booking.isAllDay),
		color,
		textColor,
		originalBooking: booking,
	};
};

const layoutEvents = (items: NormalizedEvent[]): LayoutEvent[] => {
	const sorted = [...items].sort(
		(left, right) =>
			left.startTime.getTime() - right.startTime.getTime() ||
			left.endTime.getTime() - right.endTime.getTime(),
	);
	const clusters: NormalizedEvent[][] = [];

	for (const event of sorted) {
		const cluster = clusters.find((candidate) =>
			candidate.some((item) => overlaps(item, event)),
		);
		if (cluster) cluster.push(event);
		else clusters.push([event]);
	}

	const laidOut: LayoutEvent[] = [];
	for (const cluster of clusters) {
		const lanes: NormalizedEvent[][] = [];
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
			const lane = lanes.findIndex((candidate) => candidate.includes(event));
			let laneSpan = 1;
			for (let nextLane = lane + 1; nextLane < laneCount; nextLane += 1) {
				if (lanes[nextLane].some((item) => overlaps(item, event))) break;
				laneSpan += 1;
			}
			const startMinutes =
				(event.startTime.getHours() - dayStartHour) * 60 +
				event.startTime.getMinutes();
			const durationMinutes = Math.max(
				differenceInMinutes(event.endTime, event.startTime),
				1,
			);
			if (startMinutes >= canvasMinutes) return;
				const top = minutesToTop(startMinutes);
				const height = Math.max(
					Math.min(minutesToHeight(durationMinutes), canvasHeight - top),
					0,
				);
				laidOut.push({
					...event,
					lane,
					laneCount,
					top,
					height,
					left: (lane / laneCount) * 100,
					width: (laneSpan / laneCount) * 100,
				});
		});
	}

	return laidOut;
};

const computeEventVisuals = (
	booking: BookingEvent,
	driverData: DriverDataItem[] = [],
	mergeMode = false,
	draggedBookingId: string | null = null,
) => {
	const driverColor = resolveDriverColor(booking, driverData);
	const whitePatternColor = 'rgba(255, 255, 255, 0.32)';
	const solidWhitePatternColor = '#ffffff';
	const textColor = booking.textColor ?? (isLightColor(driverColor) ? 'black' : 'white');
	const container: Record<string, string> = {
		borderRadius: '10px',
		position: 'relative',
		cursor: mergeMode ? 'move' : 'pointer',
		opacity:
			mergeMode && draggedBookingId && getBookingId(booking) === draggedBookingId
				? '0.5'
				: '1',
	};
	const subject: Record<string, string> = {};
	const time: Record<string, string> = {};

	if (booking.suggestedUserId && !booking.userId) {
		container.backgroundImage = `radial-gradient(circle at 25% 25%, ${solidWhitePatternColor} 0 10%, transparent 11%), radial-gradient(circle at 75% 75%, ${solidWhitePatternColor} 0 10%, transparent 11%)`;
		container.backgroundSize = '12px 12px, 12px 12px';
		container.backgroundPosition = '0 0, 6px 6px';
		container.backgroundColor = driverColor;
		subject.display = 'block';
		subject.padding = '0 4px';
		subject.backgroundColor = driverColor;
		subject.borderRadius = '4px';
		subject.width = '100%';
		subject.maxWidth = '100%';
		time.display = 'block';
		time.backgroundColor = driverColor;
		time.padding = '0 4px';
		time.borderRadius = '4px';
		time.width = 'fit-content';
		time.maxWidth = '100%';
	} else if (booking.userId && booking.status === 1) {
		container.backgroundImage = `linear-gradient(135deg, transparent 0 46%, ${whitePatternColor} 46% 49%, transparent 49% 100%), linear-gradient(45deg, transparent 0 46%, ${whitePatternColor} 46% 49%, transparent 49% 100%)`;
		container.backgroundSize = '22px 22px, 22px 22px';
		container.backgroundPosition = '0 0, 0 0';
		container.backgroundColor = driverColor;
	} else {
		container.backgroundColor = driverColor;
	}

	if (booking.isASAP) {
		container.outline = '2px dashed #22c55e';
		container.outlineOffset = '2px';
	}

	return {
		container,
		subject,
		time,
		textColor,
		statusBadge: computeStatusBadge(booking),
		cardBadge: computeCardBadge(booking),
	};
};

export const BookingScheduler = forwardRef<BookingSchedulerHandle, BookingSchedulerProps>(
	function BookingScheduler(
		{
			events,
			height = '100vh',
			timeStepMinutes = 30,
			defaultDate,
			selectedDate,
			currentView,
			mergeMode,
			draggedBookingId,
			driverData = [],
			showSearch = true,
			showMergeToggle = true,
			showViewToggle = true,
			onNavigate,
			onEventClick,
			onCellClick,
			onMergeModeChange,
			onMergeDragStart,
			onMergeDrop,
		},
		ref,
	) {
		const [internalActiveDate, setInternalActiveDate] = useState<Date>(() =>
			startOfDay(defaultDate ?? new Date()),
		);
		const [internalViewMode, setInternalViewMode] = useState<SchedulerView>('Day');
		const [searchQuery, setSearchQuery] = useState('');
		const [internalMergeMode, setInternalMergeMode] = useState(false);
		const [internalDraggedBookingId, setInternalDraggedBookingId] = useState<string | null>(null);
		const [hoverMinutes, setHoverMinutes] = useState<number | null>(null);
		const [isDarkMode, setIsDarkMode] = useState(false);
		const dateInputRef = useRef<HTMLInputElement | null>(null);
		const schedulerBodyRef = useRef<HTMLDivElement | null>(null);
		const canvasGridRef = useRef<HTMLDivElement | null>(null);

		const activeDate = startOfDay(
			selectedDate ? asDate(selectedDate, internalActiveDate) : internalActiveDate,
		);
		const viewMode = currentView ?? internalViewMode;
		const effectiveMergeMode = mergeMode ?? internalMergeMode;
		const effectiveDraggedBookingId =
			draggedBookingId !== undefined
				? (draggedBookingId === null ? null : String(draggedBookingId))
				: internalDraggedBookingId;

		const normalizedEvents = useMemo(
			() =>
				(events ?? [])
					.map((event) => normalizeEvent(event, driverData))
					.filter((event): event is NormalizedEvent => Boolean(event)),
			[driverData, events],
		);

		const dayEvents = useMemo(
			() =>
				normalizedEvents.filter(
					(event) =>
						event.startTime >= activeDate &&
						event.startTime < addMinutes(activeDate, canvasMinutes),
				),
			[activeDate, normalizedEvents],
		);

		const filteredEvents = useMemo(() => {
			if (!showSearch) return dayEvents;
			const query = searchQuery.trim().toLowerCase();
			if (!query) return dayEvents;
			return dayEvents.filter((event) =>
				[event.title, event.description, event.location].some((value) =>
					value?.toLowerCase().includes(query),
				),
			);
		}, [dayEvents, searchQuery, showSearch]);

		const allDayEvents = useMemo(
			() => filteredEvents.filter((event) => event.allDay),
			[filteredEvents],
		);
		const timedEvents = useMemo(
			() => filteredEvents.filter((event) => !event.allDay),
			[filteredEvents],
		);
		const laidOutEvents = useMemo(() => layoutEvents(timedEvents), [timedEvents]);
		const timeMarks = useMemo(
			() =>
				Array.from(
				{ length: Math.floor(canvasMinutes / timeStepMinutes) + 1 },
				(_, index) => index * timeStepMinutes,
			),
		[timeStepMinutes],
	);

		useImperativeHandle(ref, () => ({
			scrollTo(time) {
				const [hoursText = '0', minutesText = '0'] = time.split(':');
				const hours = Number.parseInt(hoursText, 10);
				const minutes = Number.parseInt(minutesText, 10);
				if (Number.isNaN(hours) || Number.isNaN(minutes)) return;
				schedulerBodyRef.current?.scrollTo({
					top: minutesToTop(hours * 60 + minutes),
					behavior: 'smooth',
				});
			},
		}));

		const handleNavigate = (minutesDelta: number) => {
			const nextDate = addMinutes(activeDate, minutesDelta);
			if (!selectedDate) setInternalActiveDate(startOfDay(nextDate));
			onNavigate?.(startOfDay(nextDate));
		};

		const handleViewModeChange = (nextViewMode: SchedulerView) => {
			if (!currentView) setInternalViewMode(nextViewMode);
		};

		const handleMergeModeToggle = () => {
			const nextMergeMode = !effectiveMergeMode;
			if (mergeMode === undefined) setInternalMergeMode(nextMergeMode);
			onMergeModeChange?.(nextMergeMode);
		};

		const beginMergeDrag = (bookingId: string) => {
			if (draggedBookingId === undefined) setInternalDraggedBookingId(bookingId);
			onMergeDragStart?.(bookingId);
		};

		const endMergeDrag = () => {
			if (draggedBookingId === undefined) setInternalDraggedBookingId(null);
		};

		const handleCanvasPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
			const rect = event.currentTarget.getBoundingClientRect();
			const adjustedPointerY =
				event.clientY - rect.top + event.currentTarget.scrollTop;
			const ratio = Math.min(Math.max(adjustedPointerY / rect.height, 0), 1);
			setHoverMinutes(snapToStep(ratio * canvasMinutes));
		};

		const getDateFromPointer = (clientY: number) => {
			const grid = canvasGridRef.current;
			if (!grid) return activeDate;
			const rect = grid.getBoundingClientRect();
			const adjustedPointerY = clientY - rect.top + grid.parentElement!.scrollTop;
			const ratio = Math.min(Math.max(adjustedPointerY / rect.height, 0), 1);
			const minutes = Math.min(snapToStep(ratio * canvasMinutes), canvasMinutes);
			return addMinutes(startOfDay(activeDate), minutes);
		};

		const handleCanvasClick = (event: ReactPointerEvent<HTMLDivElement>) => {
			const target = event.target as HTMLElement;
			if (target.closest('[data-scheduler-event="true"]')) return;
			onCellClick?.(getDateFromPointer(event.clientY));
		};

		const renderEventBody = (event: NormalizedEvent, compact = false) => {
			const visuals = computeEventVisuals(
				event.originalBooking,
				driverData,
				effectiveMergeMode,
				effectiveDraggedBookingId,
			);
			const showTime = !compact;
			return (
				<>
					<div className='grid min-w-0 w-full gap-0'>
						<div className='flex min-w-0 items-start gap-1'>
							{visuals.cardBadge ? (
								<span
									className={cardBadgeBaseStyle}
									style={{
										backgroundColor: visuals.cardBadge.background,
										color: visuals.cardBadge.color,
										borderColor: visuals.cardBadge.border,
									}}
								>
									{visuals.cardBadge.text}
								</span>
							) : null}
							<strong
								className={
									compact
										? 'block min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[0.78rem] font-semibold'
										: `${eventTitleClass} flex-1`
								}
								style={{ color: visuals.textColor, ...visuals.subject }}
							>
								{event.title}
							</strong>
						</div>
						{showTime ? (
							<span
								className={eventMetaClass}
								style={{ marginTop: '1px', color: visuals.textColor, ...visuals.time }}
							>
								{format(event.startTime, 'HH:mm')} - {format(event.endTime, 'HH:mm')}
							</span>
						) : null}
					</div>
					{visuals.statusBadge ? (
						<span
							className={statusBadgeBaseStyle}
							style={{
								background: visuals.statusBadge.background,
								color: visuals.statusBadge.color,
							}}
						>
							{visuals.statusBadge.text}
						</span>
					) : null}
				</>
			);
		};

		const getEventTitle = (event: NormalizedEvent) => {
			const visuals = computeEventVisuals(
				event.originalBooking,
				driverData,
				effectiveMergeMode,
				effectiveDraggedBookingId,
			);
			return [
				event.title,
				`${format(event.startTime, 'HH:mm')} - ${format(event.endTime, 'HH:mm')}`,
				event.description ? `Description: ${event.description}` : null,
				event.location ? `Location: ${event.location}` : null,
				visuals.statusBadge ? `Status: ${visuals.statusBadge.text}` : null,
			]
				.filter(Boolean)
				.join('\n');
		};

		const renderEventCard = (event: NormalizedEvent, layout?: LayoutEvent, compact = false) => {
			const visuals = computeEventVisuals(
				event.originalBooking,
				driverData,
				effectiveMergeMode,
				effectiveDraggedBookingId,
			);
			const eventId = event.eventId;
			const isDragged = effectiveDraggedBookingId === eventId;
			const isValidDropTarget =
				Boolean(effectiveMergeMode) &&
				Boolean(effectiveDraggedBookingId) &&
				effectiveDraggedBookingId !== eventId;
			const commonProps = {
				'data-scheduler-event': 'true',
				draggable: effectiveMergeMode,
				onClick: () => onEventClick?.(event.originalBooking),
				onDragStart: (dragEvent: ReactDragEvent<HTMLElement>) => {
					if (!effectiveMergeMode) return;
					dragEvent.dataTransfer.effectAllowed = 'move';
					dragEvent.dataTransfer.setData('text/plain', eventId);
					beginMergeDrag(eventId);
				},
				onDragEnd: endMergeDrag,
				onDragOver: (dragEvent: ReactDragEvent<HTMLElement>) => {
					if (!isValidDropTarget) return;
					dragEvent.preventDefault();
				},
				onDrop: (dragEvent: ReactDragEvent<HTMLElement>) => {
					if (!isValidDropTarget) return;
					dragEvent.preventDefault();
					dragEvent.stopPropagation();
					onMergeDrop?.(eventId);
					endMergeDrag();
				},
				title: getEventTitle(event),
				style: {
					...visuals.container,
					color: visuals.textColor,
					outline:
						isValidDropTarget && effectiveMergeMode
							? '2px dashed rgba(17,24,39,0.5)'
							: visuals.container.outline,
					outlineOffset:
						isValidDropTarget && effectiveMergeMode
							? '1px'
							: visuals.container.outlineOffset,
					opacity: isDragged ? '0.5' : visuals.container.opacity,
				} as React.CSSProperties,
			};

			if (compact) {
				return (
					<button
						key={eventId}
						type='button'
						className={allDayCardClass}
						{...commonProps}
					>
						{renderEventBody(event, true)}
					</button>
				);
			}

			if (!layout) return null;
			return (
				<button
					key={eventId}
					type='button'
					className={eventCardClass}
					{...commonProps}
					style={{
						...commonProps.style,
						position: 'absolute',
						top: `${layout.top + bookingVerticalGapPx}px`,
						left: `calc(${layout.left}% + ${bookingLaneGapPx}px)`,
						width: `calc(${layout.width}% - ${bookingLaneGapPx * 2}px)`,
						height: `${Math.max(layout.height - bookingVerticalGapPx * 2, 0)}px`,
					}}
				>
					{renderEventBody(event)}
				</button>
			);
		};

		const openDatePicker = () => {
			const picker = dateInputRef.current;
			if (!picker) return;
			const showPicker = (picker as HTMLInputElement & { showPicker?: () => void }).showPicker;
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

		const nowMinutes =
			isSameDay(activeDate, new Date())
				? Math.min(new Date().getHours() * 60 + new Date().getMinutes(), canvasMinutes)
				: null;

		return (
			<section
				className={`${shellClass} ${isDarkMode ? 'dark' : ''}`}
				aria-label='Custom time scheduler'
				style={{ height }}
			>
				<header className={stickyHeaderClass}>
					<div className={headerLeftClass}>
						<button
							type='button'
							className={iconButtonClass}
							aria-label='Previous day'
							onClick={() => handleNavigate(-dayMinutes)}
						>
							‹
						</button>
						<button
							type='button'
							className={iconButtonClass}
							aria-label='Next day'
							onClick={() => handleNavigate(dayMinutes)}
						>
							›
						</button>
						<button type='button' className={dateButtonClass} onClick={openDatePicker}>
							{format(activeDate, 'MMMM d, yyyy')}
							<span className='text-xs text-zinc-400'>▾</span>
						</button>
						<input
							ref={dateInputRef}
							className='sr-only'
							aria-label='Choose date'
							type='date'
							value={format(activeDate, 'yyyy-MM-dd')}
							onChange={(event) => {
								const nextDate = new Date(event.target.value);
								if (Number.isNaN(nextDate.getTime())) return;
								if (!selectedDate) setInternalActiveDate(startOfDay(nextDate));
								onNavigate?.(startOfDay(nextDate));
							}}
						/>
					</div>
					<div className={headerControlsClass}>
						{showMergeToggle ? (
							<div className={mergeControlClass}>
								<span className={mergeLabelClass}>Merge</span>
								<button
									type='button'
									role='switch'
									aria-checked={effectiveMergeMode}
									aria-label='Merge'
									className={`${mergeSwitchClass} ${
										effectiveMergeMode ? 'bg-zinc-900' : 'bg-zinc-200'
									}`}
									onClick={handleMergeModeToggle}
								>
									<span
										className={`${mergeSwitchKnobClass} ${
											effectiveMergeMode ? 'translate-x-4' : 'translate-x-0'
										}`}
									/>
								</button>
							</div>
						) : null}
						<button
							type='button'
							className={linkButtonClass}
							onClick={() => {
								const today = startOfDay(new Date());
								if (!selectedDate) setInternalActiveDate(today);
								onNavigate?.(today);
							}}
						>
							TODAY
						</button>
						{showViewToggle ? (
							<div className={filterGroupClass} role='tablist' aria-label='View mode'>
								<button
									type='button'
									className={`${linkButtonClass} ${
										viewMode === 'Day' ? linkButtonActiveClass : ''
									}`}
									onClick={() => handleViewModeChange('Day')}
								>
									DAY
								</button>
								<button
									type='button'
									className={`${linkButtonClass} ${
										viewMode === 'Agenda' ? linkButtonActiveClass : ''
									}`}
									onClick={() => handleViewModeChange('Agenda')}
								>
									AGENDA
								</button>
							</div>
						) : null}
						{showSearch ? (
							<input
								aria-label='Search booking'
								type='search'
								placeholder='Search booking'
								className={searchInputClass}
								value={searchQuery}
								onChange={(event) => setSearchQuery(event.target.value)}
							/>
						) : null}
						<div className={themeControlClass}>
							<span className={themeLabelClass}>Dark</span>
							<button
								type='button'
								role='switch'
								aria-checked={isDarkMode}
								aria-label='Dark mode'
								className={`${mergeSwitchClass} ${
									isDarkMode ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-200'
								}`}
								onClick={() => setIsDarkMode((current) => !current)}
							>
								<span
									className={`${mergeSwitchKnobClass} ${
										isDarkMode
											? 'translate-x-4 dark:bg-zinc-950'
											: 'translate-x-0'
									}`}
								/>
							</button>
						</div>
					</div>
				</header>

				<div ref={schedulerBodyRef} className={schedulerBodyClass}>
					{viewMode === 'Day' ? (
						<div>
							{allDayEvents.length ? (
								<div className={schedulerGridClass}>
									<div className={allDayLabelClass}>All Day</div>
									<div className={allDayLaneClass}>
										<div className={allDayStackClass}>
											{allDayEvents.map((event) => renderEventCard(event, undefined, true))}
										</div>
									</div>
								</div>
							) : null}

							<div className={schedulerGridClass}>
								<aside
									className={timeAxisClass}
									aria-hidden='true'
									style={{ minHeight: `${canvasHeight}px` }}
								>
									{timeMarks.map((minutes) => (
										<div
											key={minutes}
											className={timeMarkClass}
											style={{ top: `${minutesToTop(minutes)}px` }}
										>
											<span>
												{format(addMinutes(startOfDay(activeDate), minutes), 'HH:mm')}
											</span>
										</div>
									))}
								</aside>

								<div className={canvasWrapClass}>
									<div
										ref={canvasGridRef}
										className={canvasGridClass}
										style={{ minHeight: `${canvasHeight}px` }}
										onPointerMove={handleCanvasPointerMove}
										onPointerLeave={() => setHoverMinutes(null)}
										onPointerUp={() => setHoverMinutes(null)}
										onClick={handleCanvasClick}
									>
										{timeMarks.map((minutes) => (
											<div
												key={minutes}
												className={gridLineClass}
												style={{ top: `${minutesToTop(minutes)}px` }}
											/>
										))}
										<div
											className={gridLineClass}
											style={{ top: `${canvasHeight - 1}px` }}
										/>

										{nowMinutes !== null ? (
											<div
												className={nowIndicatorClass}
												style={{ top: `${minutesToTop(nowMinutes)}px` }}
											/>
										) : null}

										{laidOutEvents.map((event) => renderEventCard(event, event))}

										{hoverMinutes !== null && onCellClick ? (
											<div
												className={hoverBandClass}
												style={{ top: `${minutesToTop(hoverMinutes)}px` }}
											>
												<span className={hoverLabelClass}>
													{format(
														addMinutes(startOfDay(activeDate), hoverMinutes),
														'HH:mm',
													)}
												</span>
											</div>
										) : null}
									</div>
								</div>
							</div>
						</div>
					) : (
						<div className={agendaViewClass}>
							{filteredEvents.length ? (
								filteredEvents.map((event) => {
									const visuals = computeEventVisuals(
										event.originalBooking,
										driverData,
										effectiveMergeMode,
										effectiveDraggedBookingId,
									);
									return (
										<button
											key={event.eventId}
											type='button'
											data-scheduler-event='true'
											className={agendaCardClass}
											onClick={() => onEventClick?.(event.originalBooking)}
											style={{
												...visuals.container,
												color: visuals.textColor,
											}}
										>
											<div className='flex items-center gap-2'>
												<strong>{event.title}</strong>
												{visuals.cardBadge ? (
													<span
														className={cardBadgeBaseStyle}
														style={{
															backgroundColor: visuals.cardBadge.background,
															color: visuals.cardBadge.color,
															borderColor: visuals.cardBadge.border,
														}}
													>
														{visuals.cardBadge.text}
													</span>
												) : null}
											</div>
											<span>
												{format(event.startTime, 'PP')} ·{' '}
												{format(event.startTime, 'HH:mm')} -{' '}
												{format(event.endTime, 'HH:mm')}
											</span>
											{event.description ? (
												<small className='opacity-90'>{event.description}</small>
											) : null}
											{event.location ? (
												<small className='opacity-90'>{event.location}</small>
											) : null}
										</button>
									);
								})
							) : (
								<div className={emptyStateClass}>No bookings found for this day.</div>
							)}
						</div>
					)}
				</div>
			</section>
		);
	},
);
