import credits from './destination-credits.json'

export interface Destination {
  code: keyof typeof credits
  city: { pl: string; en: string }
  country: { pl: string; en: string }
  /** Path without size and extension: `${image}.avif`, `${image}-480.webp`... */
  image: string
  credit: (typeof credits)[keyof typeof credits]
}

const make = (
  code: keyof typeof credits,
  cityPl: string,
  cityEn: string,
  countryPl: string,
  countryEn: string,
): Destination => ({
  code,
  city: { pl: cityPl, en: cityEn },
  country: { pl: countryPl, en: countryEn },
  image: `/destinations/${code.toLowerCase()}`,
  credit: credits[code],
})

/** Popular destinations on the home page (all have direct flights from WAW in the seed). */
export const DESTINATIONS: Destination[] = [
  make('LHR', 'Londyn', 'London', 'Wielka Brytania', 'United Kingdom'),
  make('CDG', 'Paryż', 'Paris', 'Francja', 'France'),
  make('FCO', 'Rzym', 'Rome', 'Włochy', 'Italy'),
  make('BCN', 'Barcelona', 'Barcelona', 'Hiszpania', 'Spain'),
  make('AMS', 'Amsterdam', 'Amsterdam', 'Holandia', 'Netherlands'),
  make('JFK', 'Nowy Jork', 'New York', 'USA', 'USA'),
]
