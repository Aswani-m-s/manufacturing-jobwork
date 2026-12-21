export function isValidQuantity(quantity: number): boolean {
    return Number.isFinite(quantity) && quantity > 0
}

export function isDispatchWithinRequired(
    dispatched: number,
    required: number
): boolean {
    return dispatched >= 0 && required >= 0 && dispatched <= required
}

export function hasSufficientStock(
    availableStock: number,
    dispatchQuantity: number
): boolean {
    return (
        availableStock >= 0 &&
        dispatchQuantity > 0 &&
        availableStock >= dispatchQuantity
    )
}

export function isValidReceipt(
    accepted: number,
    rejected: number,
    lost: number,
    plannedQuantity: number,
    previousReturned = 0
): boolean {
    const quantities = [accepted, rejected, lost]

    if (
        quantities.some(
            (quantity) => !Number.isFinite(quantity) || quantity < 0
        )
    ) {
        return false
    }

    const total = accepted + rejected + lost

    return (
        total > 0 &&
        previousReturned >= 0 &&
        plannedQuantity >= 0 &&
        previousReturned + total <= plannedQuantity
    )
}

export function isProcessSupported(
    requiredProcess: string,
    supportedProcesses: string[]
): boolean {
    return supportedProcesses.some(
        (process) =>
            process.trim().toLowerCase() === requiredProcess.trim().toLowerCase()
    )
}