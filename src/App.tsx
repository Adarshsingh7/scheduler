import {
	BookingScheduler,
	type BookingEvent,
} from './components/BookingScheduler';

const baseDate = new Date();
baseDate.setSeconds(0, 0);
baseDate.setHours(0, 0, 0, 0);

const createTime = (dayOffset: number, hours: number, minutes: number) =>
	new Date(
		baseDate.getFullYear(),
		baseDate.getMonth(),
		baseDate.getDate() + dayOffset,
		hours,
		minutes,
		0,
		0,
	);

const seededValue = (seed: number) => {
	const x = Math.sin(seed * 9999.91) * 10000;
	return x - Math.floor(x);
};

const bookingTitles = [
	'City pickup',
	'Airport drop',
	'Hotel transfer',
	'Hospital run',
	'School contract',
	'Station pickup',
	'VIP dispatch',
	'Courier support',
	'Executive ride',
	'Night shift cover',
];

const locations = [
	'Terminal 2',
	'North Hub',
	'Central Station',
	'City Hospital',
	'West End',
	'Riverside',
	'Business Park',
	'Old Town',
];

const palette = [
	{ color: '#2563eb', textColor: '#eff6ff' },
	{ color: '#f97316', textColor: '#fff7ed' },
	{ color: '#10b981', textColor: '#ecfdf5' },
	{ color: '#8b5cf6', textColor: '#f5f3ff' },
	{ color: '#ef4444', textColor: '#fef2f2' },
	{ color: '#0f766e', textColor: '#ecfeff' },
	{ color: '#ca8a04', textColor: '#fefce8' },
	{ color: '#db2777', textColor: '#fdf2f8' },
];

const slotMinutes = 30;
const schedulerEndMinutes = 23 * 60;
const dayOffsets = Array.from({ length: 11 }, (_, index) => index - 5);
const totalBookingCount = 1000;
const allDayBookingCount = 55;
const timedBookingCount = totalBookingCount - allDayBookingCount;

const allDayBookings: BookingEvent[] = Array.from(
	{ length: allDayBookingCount },
	(_, index) => {
		const dayOffset = dayOffsets[index % dayOffsets.length];
		const tone = palette[index % palette.length];
		return {
			eventId: `all-${index + 1}`,
			title: `${['Driver availability locked', 'Airport priority', 'Fleet window', 'VIP watchlist', 'School coverage'][index % 5]} ${index + 1}`,
			startTime: createTime(dayOffset, 0, 0),
			endTime: createTime(dayOffset, 23, 0),
			color: tone.color,
			textColor: tone.textColor,
			allDay: true,
			description: `All-day dispatch note for day ${dayOffset}`,
		};
	},
);

const timedBookings: BookingEvent[] = Array.from({ length: timedBookingCount }, (_, index) => {
	const dayOffset = dayOffsets[index % dayOffsets.length];
	const cluster = Math.floor(seededValue(index + 1) * 4);
	const slotCount = schedulerEndMinutes / slotMinutes;
	const bookingsPerDay = Math.ceil(timedBookingCount / dayOffsets.length);
	const indexInDay = Math.floor(index / dayOffsets.length);
	const baseSlot = Math.floor((indexInDay / bookingsPerDay) * slotCount);
	const jitterSlots = Math.floor(seededValue(index + 11) * 5) - 2;
	const startSlot = Math.min(Math.max(baseSlot + jitterSlots, 0), slotCount - 2);
	const startTotalMinutes = startSlot * slotMinutes;
	const startHour = Math.floor(startTotalMinutes / 60);
	const startMinute = startTotalMinutes % 60;
	const maxDurationSlots = Math.max(
		1,
		Math.min(4, slotCount - startSlot),
	);
	const durationSlots =
		1 + Math.floor(seededValue(index + 21) * maxDurationSlots);
	const endTotalMinutes = Math.min(
		startTotalMinutes + durationSlots * slotMinutes,
		schedulerEndMinutes,
	);
	const endHour = Math.floor(endTotalMinutes / 60);
	const endMinute = endTotalMinutes % 60;
	const tone = palette[Math.floor(seededValue(index + 31) * palette.length)];
	const titleIndex = Math.floor(seededValue(index + 41) * bookingTitles.length);
	const locationIndex = Math.floor(seededValue(index + 51) * locations.length);

	return {
		eventId: `evt-${index + 1}`,
		title: `${bookingTitles[titleIndex]} ${index + 1}`,
		startTime: createTime(dayOffset, startHour, startMinute),
		endTime: createTime(dayOffset, endHour, endMinute),
		color: tone.color,
		textColor: tone.textColor,
		userId: index % 6 === 0 ? 4 : null,
		suggestedUserId: index % 6 === 1 ? 8 : null,
		backgroundColorRGB: tone.color,
		status: index % 6 === 0 ? 1 : 0,
		scope: index % 10 === 0 ? 4 : 0,
		paymentStatus: index % 10 === 0 ? 2 : undefined,
		isASAP: index % 13 === 0,
		description: `Assigned to dispatcher lane ${cluster + 1}`,
		location: locations[locationIndex],
	};
});

const sampleEvents: BookingEvent[] = [...allDayBookings, ...timedBookings];

function App() {
	return (
		<div className='min-h-screen w-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(15,23,42,0.04),transparent_28%),radial-gradient(circle_at_bottom_right,rgba(15,23,42,0.03),transparent_24%),linear-gradient(180deg,#f8fafc_0%,#f4f6fa_100%)] text-zinc-950'>
			<BookingScheduler
				events={sampleEvents}
				height='100dvh'
				timeStepMinutes={30}
			/>
		</div>
	);
}

export default App;
