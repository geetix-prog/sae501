import { type Travel, type TravelActivity, type TravelPoint, type TravelTransport } from "./TravelSelector/TravelElement";
import TravelHeader from "./TravelHeader";
import TravelPanels from "./TravelPanels";

export default function TravelDetail({ currentUserId, travel, points, activities, transports }: { currentUserId: number; travel: Travel; points: TravelPoint[]; activities: TravelActivity[]; transports: TravelTransport[] }) {
    return (
        <div className="px-4 pb-8 md:m-10 md:p-0">
            <TravelHeader key={travel.id} travel={travel} />
            <div className="mt-6 md:mt-8">
                <TravelPanels key={travel.id} currentUserId={currentUserId} travelTitle={travel.title} travelId={travel.id} travelRange={{ start: travel.startDate, end: travel.endDate }} initialPoints={points} initialActivities={activities} initialTransports={transports} />
            </div>
        </div>
    );
}
