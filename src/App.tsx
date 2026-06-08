import {
	BookingScheduler,
	type BookingEvent,
} from './components/BookingScheduler';

const sampleEvents: BookingEvent[] = [
	{
		eventId: 'evt-1',
		title: 'Design review',
		startTime: new Date(new Date().setHours(7, 15, 0, 0)),
		endTime: new Date(new Date().setHours(8, 15, 0, 0)),
		color: '#2563eb',
		textColor: '#eff6ff',
		description: 'Weekly design check-in',
		location: 'Room A',
	},
	{
		eventId: 'evt-2',
		title: 'Support sync',
		startTime: new Date(new Date().setHours(8, 15, 0, 0)),
		endTime: new Date(new Date().setHours(9, 45, 0, 0)),
		color: '#f97316',
		textColor: '#fff7ed',
		description: 'Overlaps the design review',
		location: 'Room B',
	},
	{
		eventId: 'evt-3',
		title: 'Planning',
		startTime: new Date(new Date().setHours(11, 0, 0, 0)),
		endTime: new Date(new Date().setHours(11, 50, 0, 0)),
		color: '#10b981',
		textColor: '#ecfdf5',
		description: 'Roadmap discussion',
		location: 'Room C',
	},
	{
		eventId: 'evt-4',
		title: 'Workshop',
		startTime: new Date(new Date().setHours(13, 0, 0, 0)),
		endTime: new Date(new Date().setHours(15, 30, 0, 0)),
		color: '#8b5cf6',
		textColor: '#f5f3ff',
		description: 'Long running session with a bigger time span',
		location: 'Main Hall',
	},
	{
		eventId: 'evt-5',
		title: 'Operations block',
		startTime: new Date(new Date().setHours(16, 15, 0, 0)),
		endTime: new Date(new Date().setHours(19, 0, 0, 0)),
		color: '#ef4444',
		textColor: '#fef2f2',
		description: 'Elastic booking to show a larger visual height',
		location: 'Ops Room',
	},
];

function App() {
	return (
		<BookingScheduler
			events={sampleEvents}
			height='100vh'
			timeStepMinutes={60}
		/>
	);
}

export default App;
