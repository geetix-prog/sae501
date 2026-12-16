import bcrypt from 'bcrypt';
import { asc, count, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.js';
import {
    activities,
    budgetCategories,
    budgetItems,
    budgets,
    destinations,
    invitations,
    kittyTransactions,
    messages,
    participations,
    planners,
    steps,
    tasks,
    transports,
    travels,
    users,
} from './schema.js';

const reset = process.argv.includes('--reset');
const userIdArg = process.argv.find((arg) => arg.startsWith('--user='));

const fakeUsers = [
    { email: 'alice@test.local', name: 'Martin', firstName: 'Alice' },
    { email: 'bob@test.local', name: 'Durand', firstName: 'Bob' },
];

async function main() {
    if (reset) {
        await db.execute(sql`
            TRUNCATE travels, participations, invitations, messages, budgets, budget_items,
                     budget_categories, planners, tasks, destinations, steps, transports, activities,
                     kitty_transactions
            RESTART IDENTITY CASCADE
        `);
        await db.delete(users).where(inArray(users.email, fakeUsers.map((u) => u.email)));
    }

    const [{ total }] = await db.select({ total: count() }).from(travels);
    if (total > 0) {
        console.log(`La base contient déjà ${total} voyage(s). Relance avec --reset pour repartir de zéro.`);
        return;
    }

    const [me] = userIdArg
        ? await db.select().from(users).where(eq(users.id, Number(userIdArg.split('=')[1])))
        : await db.select().from(users).orderBy(asc(users.id)).limit(1);

    if (!me) {
        throw new Error("Aucun utilisateur trouvé : inscris-toi d'abord ou passe --user=<id>.");
    }

    const password = await bcrypt.hash('password123', 12);
    await db
        .insert(users)
        .values(fakeUsers.map((u) => ({ ...u, password })))
        .onConflictDoNothing({ target: users.email });
    const [alice, bob] = await Promise.all(
        fakeUsers.map(async (u) => (await db.select().from(users).where(eq(users.email, u.email)))[0]),
    );

    await db.transaction(async (tx) => {
        const [lisbonne, porto, tokyo, kyoto, rome] = await tx
            .insert(destinations)
            .values([
                { name: 'Lisbonne', country: 'Portugal', latitude: 38.7223, longitude: -9.1393 },
                { name: 'Porto', country: 'Portugal', latitude: 41.1579, longitude: -8.6291 },
                { name: 'Tokyo', country: 'Japon', latitude: 35.6762, longitude: 139.6503 },
                { name: 'Kyoto', country: 'Japon', latitude: 35.0116, longitude: 135.7681 },
                { name: 'Rome', country: 'Italie', latitude: 41.9028, longitude: 12.4964 },
            ])
            .returning();

        const [train, avion, hotel, restaurant, musee] = await tx
            .insert(budgetCategories)
            .values([
                { category: 'Transport', subcategory: 'Train' },
                { category: 'Transport', subcategory: 'Avion' },
                { category: 'Hébergement', subcategory: 'Hôtel' },
                { category: 'Restauration', subcategory: 'Restaurant' },
                { category: 'Activités', subcategory: 'Musée' },
            ])
            .returning();

        const [portugal, japon, romeTrip, bobTrip] = await tx
            .insert(travels)
            .values([
                {
                    title: 'Road trip au Portugal',
                    description: 'De Lisbonne à Porto en passant par la côte.',
                    startDate: '2027-04-10',
                    endDate: '2027-04-20',
                },
                {
                    title: 'Japon au printemps',
                    description: 'Les cerisiers en fleurs entre Tokyo et Kyoto.',
                    startDate: '2027-03-25',
                    endDate: '2027-04-08',
                },
                {
                    title: 'Week-end à Rome',
                    description: "Trois jours pour voir l'essentiel.",
                    startDate: '2027-06-05',
                    endDate: '2027-06-08',
                },
                {
                    title: 'Voyage de Bob',
                    description: "Voyage dont tu ne fais pas partie, pour tester les droits d'accès.",
                    startDate: '2027-09-01',
                    endDate: '2027-09-10',
                },
            ])
            .returning();

        const [mePortugal, alicePortugal, , meJapon, , aliceRome, meRome] = await tx
            .insert(participations)
            .values([
                { userId: me.id, travelId: portugal.id, role: 'owner' },
                { userId: alice.id, travelId: portugal.id, role: 'member' },
                { userId: bob.id, travelId: portugal.id, role: 'member' },
                { userId: me.id, travelId: japon.id, role: 'owner' },
                { userId: alice.id, travelId: japon.id, role: 'member' },
                { userId: alice.id, travelId: romeTrip.id, role: 'owner' },
                { userId: me.id, travelId: romeTrip.id, role: 'member' },
                { userId: bob.id, travelId: bobTrip.id, role: 'owner' },
            ])
            .returning();

        await tx.insert(invitations).values([
            {
                senderParticipationId: mePortugal.id,
                travelId: portugal.id,
                recipientEmail: 'charlie@test.local',
                status: 'pending',
                expiresAt: new Date('2027-04-01T00:00:00Z'),
            },
            {
                senderParticipationId: meJapon.id,
                travelId: japon.id,
                recipientEmail: 'bob@test.local',
                status: 'declined',
            },
        ]);

        await tx.insert(messages).values([
            { participationId: mePortugal.id, travelId: portugal.id, content: 'On loue une voiture à Lisbonne ?' },
            { participationId: alicePortugal.id, travelId: portugal.id, content: "Oui, j'ai trouvé une agence près de la gare." },
            { participationId: aliceRome.id, travelId: romeTrip.id, content: 'Pensez à réserver le Colisée !' },
        ]);

        const [portugalPlanner, japonPlanner, romePlanner, myPortugalPlanner] = await tx
            .insert(planners)
            .values([
                { travelId: portugal.id, title: 'Itinéraire', type: 'shared' },
                { travelId: japon.id, title: 'Itinéraire', type: 'shared' },
                { travelId: romeTrip.id, title: 'Programme', type: 'shared' },
                { travelId: portugal.id, participationId: mePortugal.id, title: 'Ma liste perso', type: 'personal' },
            ])
            .returning();

        await tx.insert(tasks).values([
            { plannerId: portugalPlanner.id, title: 'Réserver la voiture', itemType: 'booking', done: true, dueDate: '2027-03-01' },
            { plannerId: portugalPlanner.id, title: "Acheter l'assurance voyage", itemType: 'checklist', dueDate: '2027-03-15' },
            { plannerId: myPortugalPlanner.id, title: 'Faire la valise', itemType: 'checklist', dueDate: '2027-04-09' },
            { plannerId: japonPlanner.id, title: 'Commander le JR Pass', itemType: 'booking', dueDate: '2027-02-15' },
            { plannerId: romePlanner.id, title: 'Réserver le Colisée', itemType: 'booking', done: true },
        ]);

        const [stepLisbonne, stepPorto, stepTokyo, stepKyoto, stepRome] = await tx
            .insert(steps)
            .values([
                { plannerId: portugalPlanner.id, destinationId: lisbonne.id, arrivalDate: '2027-04-10', departureDate: '2027-04-15', position: 1 },
                { plannerId: portugalPlanner.id, destinationId: porto.id, arrivalDate: '2027-04-15', departureDate: '2027-04-20', position: 2 },
                { plannerId: japonPlanner.id, destinationId: tokyo.id, arrivalDate: '2027-03-25', departureDate: '2027-04-01', position: 1 },
                { plannerId: japonPlanner.id, destinationId: kyoto.id, arrivalDate: '2027-04-01', departureDate: '2027-04-08', position: 2 },
                { plannerId: romePlanner.id, destinationId: rome.id, arrivalDate: '2027-06-05', departureDate: '2027-06-08', position: 1 },
            ])
            .returning();

        await tx.insert(transports).values([
            {
                departureStepId: stepLisbonne.id,
                arrivalStepId: stepPorto.id,
                mode: 'train',
                departureAt: new Date('2027-04-15T09:00:00+01:00'),
                arrivalAt: new Date('2027-04-15T11:50:00+01:00'),
                details: 'Alfa Pendular, voiture 3',
            },
            {
                departureStepId: stepTokyo.id,
                arrivalStepId: stepKyoto.id,
                mode: 'shinkansen',
                departureAt: new Date('2027-04-01T08:00:00+09:00'),
                arrivalAt: new Date('2027-04-01T10:15:00+09:00'),
            },
        ]);

        await tx.insert(activities).values([
            { stepId: stepLisbonne.id, title: 'Tour de Belém', category: 'Monument', startAt: new Date('2027-04-11T10:00:00+01:00'), endAt: new Date('2027-04-11T12:00:00+01:00'), address: 'Av. Brasília, Lisboa' },
            { stepId: stepLisbonne.id, title: 'Dîner fado', category: 'Restaurant', startAt: new Date('2027-04-12T20:00:00+01:00'), address: 'Alfama, Lisboa' },
            { stepId: stepPorto.id, title: 'Caves de porto', category: 'Dégustation', startAt: new Date('2027-04-16T15:00:00+01:00'), address: 'Vila Nova de Gaia' },
            { stepId: stepTokyo.id, title: 'Parc Ueno', category: 'Nature', description: 'Hanami sous les cerisiers', startAt: new Date('2027-03-27T11:00:00+09:00') },
            { stepId: stepKyoto.id, title: 'Fushimi Inari', category: 'Temple', startAt: new Date('2027-04-02T07:30:00+09:00'), address: 'Fushimi-ku, Kyoto' },
            { stepId: stepRome.id, title: 'Colisée', category: 'Monument', startAt: new Date('2027-06-06T09:00:00+02:00'), endAt: new Date('2027-06-06T11:00:00+02:00'), address: 'Piazza del Colosseo, Roma' },
        ]);

        const [myPortugalBudget, myJaponBudget, myRomeBudget] = await tx
            .insert(budgets)
            .values([
                { participationId: mePortugal.id, maxAmount: 1200, currency: 'EUR' },
                { participationId: meJapon.id, maxAmount: 350000, currency: 'JPY' },
                { participationId: meRome.id, maxAmount: 500, currency: 'EUR' },
            ])
            .returning();

        await tx.insert(kittyTransactions).values([
            { travelId: portugal.id, participationId: mePortugal.id, type: 'income', amount: 200, reason: 'Ma part pour le road trip' },
            { travelId: portugal.id, participationId: alicePortugal.id, type: 'income', amount: 200, reason: "Part d'Alice" },
            { travelId: portugal.id, participationId: alicePortugal.id, type: 'expense', amount: 186.4, reason: 'Location de la voiture' },
            { travelId: romeTrip.id, participationId: aliceRome.id, type: 'income', amount: 100, reason: 'Avance pour les billets' },
            { travelId: romeTrip.id, participationId: meRome.id, type: 'expense', amount: 48, reason: 'Billets Colisée x2' },
        ]);

        await tx.insert(budgetItems).values([
            { budgetId: myPortugalBudget.id, categoryId: train.id, label: 'Train Lisbonne → Porto', plannedAmount: 35, actualAmount: 31.5, status: 'paid', bookingReference: 'CP-48213' },
            { budgetId: myPortugalBudget.id, categoryId: hotel.id, label: 'Hôtel à Lisbonne (5 nuits)', plannedAmount: 450, status: 'booked', address: 'Rua Augusta 100, Lisboa' },
            { budgetId: myPortugalBudget.id, categoryId: restaurant.id, label: 'Restaurants', plannedAmount: 300, status: 'planned' },
            { budgetId: myJaponBudget.id, categoryId: avion.id, label: 'Vol Paris → Tokyo', plannedAmount: 120000, actualAmount: 118500, status: 'paid', bookingReference: 'AF276' },
            { budgetId: myJaponBudget.id, categoryId: hotel.id, label: 'Ryokan à Kyoto', plannedAmount: 90000, status: 'booked', notes: 'Dîner kaiseki inclus' },
            { budgetId: myRomeBudget.id, categoryId: musee.id, label: 'Billets Colisée', plannedAmount: 24, actualAmount: 24, status: 'paid' },
        ]);
    });

    console.log(`Données de test ajoutées pour ${me.email} (id ${me.id}).`);
    console.log('Comptes de test : alice@test.local / bob@test.local, mot de passe : password123');
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
