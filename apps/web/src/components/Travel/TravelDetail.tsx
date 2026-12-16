import { type Travel, type TravelActivity, type TravelPoint, type TravelTransport } from "./TravelSelector/TravelElement";
import TravelHeader from "./TravelHeader";
import TravelPanels from "./TravelPanels";

export default function TravelDetail({ travel, points, activities, transports }: { travel: Travel; points: TravelPoint[]; activities: TravelActivity[]; transports: TravelTransport[] }) {
    return (
        <div className="m-10">
            <TravelHeader key={`${travel.id}-${travel.title}-${travel.startDate}-${travel.endDate}-${travel.description}`} travel={travel} />
            <div className="mt-8">
                <TravelPanels key={travel.id} travelId={travel.id} travelRange={{ start: travel.startDate, end: travel.endDate }} initialPoints={points} initialActivities={activities} initialTransports={transports} />
            </div>
        </div>
    );
}
