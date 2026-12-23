/**
 * Event Ticket Service
 * Handles Stripe payment processing for event ticket purchases
 */

import { supabase } from '../lib/supabase';
import { apiFetch } from '../lib/apiClient';
import { friendlyError } from '../utils/friendlyError';

export interface TicketPaymentIntent {
  clientSecret: string;
  paymentIntentId: string;
  amount: number; // what Stripe actually charges (USD for GHS purchases, same as currency otherwise)
  currency: string;
  // Only present for GHS purchases — the GHS amount/currency to show the buyer, since Stripe
  // itself never sees GHS (converted to USD server-side before the PaymentIntent is created).
  displayAmount?: number;
  displayCurrency?: string;
  customerId?: string;
  customerEphemeralKeySecret?: string;
}

export interface PurchaseTicketParams {
  eventId: string;
  quantity: number;
  priceGbp?: number;
  priceNgn?: number;
  currency: 'GBP' | 'NGN' | 'GHS';
  tierId?: string;
}

export interface EventTicketTierCurrencyInfo {
  standardPrice: number;
  effectivePrice: number;
  discountActive: boolean;
  discountRemaining: number | null;
  soldOut: boolean;
  remaining: number | null;
}

export interface EventTicketTier {
  id: string;
  name: string;
  description?: string;
  price_gbp?: number;
  price_ngn?: number;
  quantity_available?: number;
  quantity_sold?: number;
  discount_percent?: number;
  discount_quantity_limit?: number;
  discount_quantity_used?: number;
  display_order?: number;
  price_ghs?: number;
  gbp?: EventTicketTierCurrencyInfo;
  ngn?: EventTicketTierCurrencyInfo;
  ghs?: EventTicketTierCurrencyInfo;
}

export interface EventTicket {
  id: string;
  event_id: string;
  user_id: string;
  ticket_code: string;
  quantity: number;
  amount_paid: number;
  currency: string;
  payment_intent_id: string;
  purchase_date: string;
  status: 'active' | 'used' | 'refunded';
  event?: any;
}

export interface ValidateTicketResult {
  valid: boolean;
  ticket?: EventTicket;
  message: string;
  already_used?: boolean;
  // Set client-side (not part of the server's 200 response) to distinguish
  // "this account isn't the organiser" and "we couldn't reach the server" from
  // an actual invalid/refused ticket — neither should be shown as a denied scan.
  forbidden?: boolean;
  serverError?: boolean;
}

export interface OrganizerTicketSaleAmount {
  currency: string;
  amount: number;
}

export interface OrganizerTicketSaleTicket {
  id: string;
  ticket_code: string;
  buyer_name: string;
  quantity: number;
  amount_paid: number;
  currency: string;
  organizer_amount: number;
  platform_fee: number;
  purchase_date: string;
  status: 'active' | 'used' | 'refunded' | 'cancelled';
  payment_intent_id: string;
}

export interface OrganizerTicketSalesResponse {
  event: {
    id: string;
    title: string;
    max_attendees: number | null;
    current_attendees: number;
  };
  statistics: {
    total_tickets_sold: number;
    active_tickets: number;
    refunded_tickets: number;
    remaining_capacity: number;
    revenue: OrganizerTicketSaleAmount[];
    refunded: OrganizerTicketSaleAmount[];
  };
  tickets: OrganizerTicketSaleTicket[];
}

export const EventTicketService = {
  /**
   * Create a payment intent for event ticket purchase
   */
  async createTicketPaymentIntent(params: PurchaseTicketParams): Promise<TicketPaymentIntent> {
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error('User not authenticated');
      }

      console.log('🎟️ Creating payment intent for event ticket:', params);

      const response = await apiFetch<{
        success?: boolean;
        data?: TicketPaymentIntent;
        clientSecret?: string;
        paymentIntentId?: string;
        amount?: number;
        currency?: string;
        displayAmount?: number;
        displayCurrency?: string;
        customer_id?: string;
        ephemeral_key_secret?: string;
      }>('/api/events/create-ticket-payment-intent', {
        method: 'POST',
        session,
        body: JSON.stringify(params),
      });

      const payload = (response && 'success' in response && response.success && response.data)
        ? response.data
        : response;

      if (!payload?.clientSecret || !payload?.paymentIntentId) {
        throw new Error('Failed to create payment intent');
      }

      console.log('✅ Ticket payment intent created:', payload.paymentIntentId);

      const rootCustomerId = (response as any).customer_id;
      const rootEphemeralKey = (response as any).ephemeral_key_secret;

      return {
        clientSecret: payload.clientSecret,
        paymentIntentId: payload.paymentIntentId,
        amount: payload.amount || 0,
        currency: payload.currency || params.currency,
        displayAmount: (payload as any).displayAmount ?? (response as any).displayAmount,
        displayCurrency: (payload as any).displayCurrency ?? (response as any).displayCurrency,
        customerId: (payload as any).customer_id || rootCustomerId || undefined,
        customerEphemeralKeySecret: (payload as any).ephemeral_key_secret || rootEphemeralKey || undefined,
      };
    } catch (error) {
      console.error('❌ Error creating ticket payment intent:', error);
      throw error;
    }
  },

  /**
   * Get an event's ticket tiers, if it has any. Public endpoint, no auth required — an
   * empty array means the event has no tiers and uses its own flat price fields as usual.
   */
  async getTicketTiers(eventId: string): Promise<EventTicketTier[]> {
    try {
      const response = await apiFetch<{ tiers?: EventTicketTier[] }>(
        `/api/events/${eventId}/ticket-tiers`,
        { method: 'GET' }
      );
      return response?.tiers || [];
    } catch (error) {
      console.error('❌ Error fetching ticket tiers:', error);
      return [];
    }
  },

  /**
   * Confirm ticket purchase (after Stripe confirmation)
   */
  async confirmTicketPurchase(
    paymentIntentId: string,
    eventId: string,
    quantity: number,
    amount: number,
    currency: string
  ): Promise<EventTicket> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;

      if (!session?.access_token || !user) {
        throw new Error('User not authenticated');
      }

      console.log('✅ Confirming ticket purchase:', paymentIntentId);

      const response = await apiFetch<{ ticket?: EventTicket }>(
        '/api/events/confirm-ticket-purchase',
        {
          method: 'POST',
          session,
          body: JSON.stringify({
            paymentIntentId,
            eventId,
            quantity,
            amount,
            currency,
          }),
        }
      );

      const ticket = response?.ticket || (response as EventTicket);
      console.log('🎟️ Ticket purchase confirmed:', ticket.ticket_code);

      return ticket;
    } catch (error) {
      console.error('❌ Error confirming ticket purchase:', error);
      throw error;
    }
  },

  /**
   * Get user's tickets for an event
   */
  async getUserEventTickets(eventId: string): Promise<EventTicket[]> {
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session?.user?.id) {
        return [];
      }

      const { data, error } = await supabase
        .from('purchased_event_tickets')
        .select('*')
        .eq('event_id', eventId)
        .eq('user_id', session.user.id)
        .in('status', ['active', 'used'])
        .order('purchase_date', { ascending: false });

      if (error) {
        console.error('Error fetching user tickets:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Error getting user event tickets:', error);
      return [];
    }
  },

  /**
   * Get all user's tickets
   */
  async getAllUserTickets(): Promise<EventTicket[]> {
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session?.user?.id) {
        return [];
      }

      const { data, error } = await supabase
        .from('purchased_event_tickets')
        .select(`
          *,
          event:events(
            id,
            title,
            event_date,
            location,
            venue,
            image_url
          )
        `)
        .eq('user_id', session.user.id)
        .in('status', ['active', 'used'])
        .order('purchase_date', { ascending: false });

      if (error) {
        console.error('Error fetching all user tickets:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Error getting all user tickets:', error);
      return [];
    }
  },

  /**
   * Validate a ticket code at the door. A 403/500 is never shown as an invalid
   * ticket — those are distinguished via `forbidden`/`serverError` so the scan
   * screen can tell "not the organiser" and "couldn't check" apart from an
   * actual denied entry.
   */
  async validateTicket(ticketCode: string): Promise<ValidateTicketResult> {
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session?.access_token) {
        return { valid: false, serverError: true, message: 'You must be logged in to scan tickets.' };
      }

      const result = await apiFetch<{ valid: boolean; ticket?: EventTicket; message: string; already_used?: boolean }>(
        '/api/events/validate-ticket',
        {
          method: 'POST',
          session,
          body: JSON.stringify({ ticketCode }),
        }
      );

      return result;
    } catch (error: any) {
      console.error('❌ Error validating ticket:', error);
      if (error?.status === 403) {
        return { valid: false, forbidden: true, message: friendlyError(error, "You're not this event's organiser.") };
      }
      return { valid: false, serverError: true, message: "Couldn't check, try again." };
    }
  },

  /**
   * Organiser-only ticket sales list: buyers, revenue and refunds per currency.
   */
  async getOrganizerTicketSales(eventId: string): Promise<OrganizerTicketSalesResponse> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      throw new Error('User not authenticated');
    }
    return apiFetch<OrganizerTicketSalesResponse>(`/api/events/${eventId}/tickets`, {
      method: 'GET',
      session,
    });
  },

  /**
   * Generate QR code data for ticket
   */
  generateTicketQRData(ticket: EventTicket): string {
    return JSON.stringify({
      ticketId: ticket.id,
      ticketCode: ticket.ticket_code,
      eventId: ticket.event_id,
      userId: ticket.user_id,
      quantity: ticket.quantity,
    });
  },
};

export default EventTicketService;
