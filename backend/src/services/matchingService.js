const priorityPoints = {
    Critical: 40,
    High: 30,
    Medium: 20,
    Low: 10
};

const normalize = (value) =>
    String(value || "").trim().toLowerCase();

export const calculateMatch = (donation, request) => {

    if (donation.category !== request.category) {
        return null;
    }

    const availableQuantity =
        donation.remainingQuantity ?? donation.quantity;

    const requiredQuantity = request.remainingQuantity;

    if (availableQuantity <= 0 || requiredQuantity <= 0) {
        return null;
    }

    // 1. Emergency priority
    const priorityScore =
        priorityPoints[request.priority] || 0;

    // 2. Location compatibility
    const sameCity =
        normalize(donation.city) === normalize(request.city);

    const locationScore = sameCity ? 30 : 0;

    // 3. Quantity compatibility
    const allocatedQuantity = Math.min(
        availableQuantity,
        requiredQuantity
    );

    const quantityScore = Math.round(
        (allocatedQuantity / requiredQuantity) * 20
    );

    // 4. Waiting time
    const waitingHours = Math.max(
        0,
        (Date.now() - new Date(request.createdAt).getTime())
        / (1000 * 60 * 60)
    );

    const waitingScore = Math.min(
        10,
        Math.floor(waitingHours / 6)
    );

    const totalScore =
        priorityScore +
        locationScore +
        quantityScore +
        waitingScore;

    return {
        donationId: donation.donationId,
        requestId: request.requestId,

        donationTitle: donation.title,
        shelterName: request.shelterName,

        category: donation.category,
        priority: request.priority,

        donationCity: donation.city,
        shelterCity: request.city,

        availableQuantity,
        requiredQuantity,
        recommendedQuantity: allocatedQuantity,

        remainingDonationQuantity:
            availableQuantity - allocatedQuantity,

        remainingRequestQuantity:
            requiredQuantity - allocatedQuantity,

        matchScore: totalScore,

        scoreBreakdown: {
            priority: priorityScore,
            location: locationScore,
            quantity: quantityScore,
            waitingTime: waitingScore
        },

        reasons: [
            `${request.priority} priority requirement`,
            sameCity
                ? "Donation and shelter are in the same city"
                : "Intercity transportation required",
            `Can fulfill ${allocatedQuantity} of ${requiredQuantity} required items`
        ]
    };
};