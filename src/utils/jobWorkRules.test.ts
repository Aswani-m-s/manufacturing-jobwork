import { describe, expect, it } from 'vitest'
import {
    isValidQuantity,
    isDispatchWithinRequired,
    hasSufficientStock,
    isValidReceipt,
    isProcessSupported,
} from './jobWorkRules'

describe('Manufacturing Job Work Business Rules', () => {
    it('accepts a positive quantity', () => {
        expect(isValidQuantity(10)).toBe(true)
    })

    it('rejects zero and negative quantities', () => {
        expect(isValidQuantity(0)).toBe(false)
        expect(isValidQuantity(-5)).toBe(false)
    })

    it('prevents dispatch beyond required quantity', () => {
        expect(isDispatchWithinRequired(5, 10)).toBe(true)
        expect(isDispatchWithinRequired(12, 10)).toBe(false)
    })

    it('prevents dispatch when factory stock is insufficient', () => {
        expect(hasSufficientStock(20, 10)).toBe(true)
        expect(hasSufficientStock(5, 10)).toBe(false)
    })

    it('prevents receipts exceeding planned output', () => {
        expect(isValidReceipt(5, 2, 1, 10)).toBe(true)
        expect(isValidReceipt(8, 2, 1, 10)).toBe(false)
    })

    it('checks subcontractor process suitability', () => {
        expect(
            isProcessSupported('Fabrication', ['Welding', 'Fabrication'])
        ).toBe(true)

        expect(
            isProcessSupported('Painting', ['Welding', 'Fabrication'])
        ).toBe(false)
    })
})