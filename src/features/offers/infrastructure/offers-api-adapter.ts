import type { OfferRepository } from '@/features/offers/domain/offer-repository'
import { listOffers, saveOffer } from '@/lib/offers-api'

export class OffersApiAdapter implements OfferRepository {
  listOffers = listOffers
  saveOffer = saveOffer
}
