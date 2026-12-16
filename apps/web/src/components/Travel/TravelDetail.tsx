import { type Travel, type TravelActivity, type TravelPoint, type TravelTransport } from "./TravelSelector/TravelElement";
import Calendar from '@/assets/calendar.svg';
import TravelPanels from "./TravelPanels";

export const formatDate = (value: string | null) => value ? new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";

export default function TravelDetail({ travel, points, activities, transports }: { travel: Travel; points: TravelPoint[]; activities: TravelActivity[]; transports: TravelTransport[] }) {
    return (
        <div className="m-10">
            <div className="flex gap-2">
                <img src={Calendar.src} alt="" />
                <p className="text-dark">{formatDate(travel?.startDate)} - {formatDate(travel?.endDate)}</p>
            </div>
            <h3 className="text-dark text-5xl font-bold">{travel.title}</h3>
            <div className="mt-8">
                <TravelPanels key={travel.id} travelId={travel.id} travelRange={{ start: travel.startDate, end: travel.endDate }} initialPoints={points} initialActivities={activities} initialTransports={transports} />
            </div>
        </div>
    );
}
