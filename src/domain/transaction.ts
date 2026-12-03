export type TransactionType = 'credit_card' | 'recurring' | 'subscription'

export interface Transaction {
  id: string
  user_id: string
  card_id: string | null
  category_id: string
  description: string
  total_amount: number
  type: TransactionType
  total_installments: number
  purchase_date: string
  is_recurring: boolean
  // First month NOT covered by the recurrence; null means open-ended. Set when
  // a recorrente is cut with "este e próximos", so the auto-extension knows the
  // charge ended instead of refilling the months that were just deleted.
  recurrence_ends_at: string | null
}

// A new lançamento is never born already ended.
export type TransactionCreate = Omit<Transaction, 'id' | 'user_id' | 'recurrence_ends_at'>

export interface ActiveSubscription {
  transactionId: string
  description: string
  monthlyAmount: number
}
