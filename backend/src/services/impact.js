const sum = (items, field) => {
    return items.reduce(
        (total, item) => total + (item[field] ?? 0),
        0
    );
};

const percentage = (value, total) => {
    return total > 0
        ? Number(((value / total) * 100).toFixed(1))
        : null;
};

export const summarize = (
    donations,
    requests,
    pickups
) => {

    const activeDonations = donations.filter(
        d => d.status !== "Cancelled"
    );

    const activeRequests = requests.filter(
        r => r.status !== "Cancelled"
    );

    const activePickups = pickups.filter(
        p => p.status !== "Cancelled"
    );

    const completedPickups = activePickups.filter(
        p => p.status === "Delivered"
    );

    const offered = sum(activeDonations, "quantity");

    const delivered = sum(
        activeDonations,
        "deliveredQuantity"
    );

    const reserved = sum(
        activeDonations,
        "reservedQuantity"
    );

    const available = activeDonations.reduce(
        (total, donation) =>
            total + (
                donation.remainingQuantity ??
                donation.quantity
            ),
        0
    );

    // Category-wise analytics
    const categories = new Map();

    for (const donation of activeDonations) {

        const category = donation.category;

        if (!categories.has(category)) {
            categories.set(category, {
                category,
                available: 0,
                reserved: 0,
                delivered: 0
            });
        }

        const current = categories.get(category);

        current.available +=
            donation.remainingQuantity ??
            donation.quantity;

        current.reserved +=
            donation.reservedQuantity ?? 0;

        current.delivered +=
            donation.deliveredQuantity ?? 0;
    }

    // Daily delivery analytics
    const dailyData = new Map();

    const formatter = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Kolkata"
    });

    for (const pickup of completedPickups) {

        const time = Date.parse(
            pickup.confirmAt ?? pickup.updatedAt
        );

        if (!Number.isFinite(time)) continue;

        const date = formatter.format(time);

        if (!dailyData.has(date)) {
            dailyData.set(date, {
                date,
                deliveries: 0,
                items: 0
            });
        }

        const day = dailyData.get(date);

        day.deliveries++;
        day.items += pickup.quantity;
    }

    return {
        inventory: {
            offered,
            available,
            reserved,
            delivered,
            deliveredPercent: percentage(
                delivered,
                offered
            )
        },

        pickups: {
            total: activePickups.length,
            completed: completedPickups.length,

            completionPercent: percentage(
                completedPickups.length,
                activePickups.length
            )
        },

        requests: {
            total: activeRequests.length,

            fulfilled: activeRequests.filter(
                r => r.status === "Fulfilled"
            ).length,

            fulfilledItems: sum(
                activeRequests,
                "fulfilledQuantity"
            ),

            unreservedItems: sum(
                activeRequests,
                "remainingQuantity"
            ),

            criticalOpen: activeRequests.filter(
                r =>
                    r.priority === "Critical" &&
                    r.remainingQuantity > 0
            ).length
        },

        byCategory: Array.from(categories.values()),

        dailyIST: Array.from(dailyData.values()).sort(
            (a, b) => a.date.localeCompare(b.date)
        ),

        totalsAgree:
            offered === available + reserved + delivered &&
            delivered === sum(completedPickups, "quantity") &&
            delivered === sum(activeRequests, "fulfilledQuantity") &&
            reserved === sum(activeRequests, "reservedQuantity")
    };
};