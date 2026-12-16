import TravelElement, { type Travel } from "./TravelElement";

export default function TravelsList({ travels, selectedId }: { travels: Travel[]; selectedId: number | null }) {
    return (
        <div className="w-full m-5 space-y-3">
            <span className="block uppercase text-dark">Mes voyages</span>

            {travels.length === 0 ? (
                <p>Aucun voyage pour le moment.</p>
            ) : (
                travels.map((travel) => (
                    <TravelElement key={travel.id} travel={travel} selected={travel.id === selectedId} />
                ))
            )}
        </div>
    );
}
