import {
	BookingScheduler,
	type BookingEvent,
} from './components/BookingScheduler';

const baseDate = new Date();
baseDate.setSeconds(0, 0);

const createTime = (hours: number, minutes: number) =>
	new Date(
		baseDate.getFullYear(),
		baseDate.getMonth(),
		baseDate.getDate(),
		hours,
		minutes,
		0,
		0,
	);

const seededValue = (seed: number) => {
	const x = Math.sin(seed * 9999.91) * 10000;
	return x - Math.floor(x);
};

const allDayBookings: BookingEvent[] = [
	{
		eventId: 'evt-0',
		title: 'Driver availability locked',
		startTime: createTime(0, 0),
		endTime: createTime(23, 59),
		color: '#111827',
		textColor: '#f9fafb',
		allDay: true,
	},
	{
		eventId: 'evt-0b',
		title: 'Airport transfer priority',
		startTime: createTime(0, 0),
		endTime: createTime(23, 59),
		color: '#dbeafe',
		textColor: '#1d4ed8',
		allDay: true,
	},
	{
		eventId: 'evt-0c',
		title: 'Fleet maintenance window',
		startTime: createTime(0, 0),
		endTime: createTime(23, 59),
		color: '#dcfce7',
		textColor: '#166534',
		allDay: true,
	},
	{
		eventId: 'evt-0d',
		title: 'VIP booking watchlist',
		startTime: createTime(0, 0),
		endTime: createTime(23, 59),
		color: '#fef3c7',
		textColor: '#92400e',
		allDay: true,
	}
];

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
const timedBookingCount = 44;

const timedBookings: BookingEvent[] = Array.from({ length: 44 }, (_, index) => {
	const cluster = Math.floor(seededValue(index + 1) * 4);
	const slotCount = schedulerEndMinutes / slotMinutes;
	const baseSlot = Math.floor((index / timedBookingCount) * slotCount);
	const jitterSlots = Math.floor(seededValue(index + 11) * 3) - 1;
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
		startTime: createTime(startHour, startMinute),
		endTime: createTime(endHour, endMinute),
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
