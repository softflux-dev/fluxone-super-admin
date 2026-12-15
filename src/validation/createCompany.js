import { z } from 'zod'
import { COUNTRIES, CURRENCIES as CURRENCY_OPTIONS, INDUSTRIES as INDUSTRY_OPTIONS } from '../lib/data.js'
import { DIAL_CODES } from '../lib/phone.js'

const STATES_BY_COUNTRY = Object.fromEntries(COUNTRIES.map(({ name, states }) => [name, Object.keys(states)]))
const PHONE_LENGTHS = Object.fromEntries(DIAL_CODES.map(({ code, len }) => [code, len]))

const englishMessage = 'Only English characters are allowed.'
const english = (max, label) =>
  z.string().regex(/^[\x20-\x7E\r\n\t]*$/, englishMessage).trim().max(max, `${label} is too long.`)
const letters = (value) => (value.match(/[A-Za-z]/g) || []).length
const selection = (values, message) =>
  z.string().regex(/^[\x20-\x7E]*$/, englishMessage).refine((value) => values.includes(value), message)

const companyPhone = z.string().regex(/^[\x20-\x7E]*$/, englishMessage).superRefine((value, ctx) => {
  if (!value) return
  const dial = Object.keys(PHONE_LENGTHS).find((code) => value.startsWith(code))
  const issue = (message) => ctx.addIssue({ code: 'custom', message })
  if (!dial) return issue('Enter only digits after a valid country code.')
  const national = value.slice(dial.length)
  if (!national || /\D/.test(national)) return issue('Enter only digits after a valid country code.')
  if (national.length !== PHONE_LENGTHS[dial]) return issue(`Enter ${PHONE_LENGTHS[dial]} digits after ${dial}.`)
  if (dial === '+92' && !national.startsWith('3')) issue('Pakistan mobile numbers start with 3, for example 3001234567.')
}).default('')

const createCompanyBody = z.object({
  name: english(100, 'Company name')
    .refine((value) => letters(value) >= 3, 'Company name must include at least 3 letters.')
    .regex(/^[A-Za-z0-9 &'\-.]*$/, 'Use only letters, numbers, spaces, and the symbols &, apostrophe, hyphen, and period.'),
  industry: selection(INDUSTRY_OPTIONS, 'Choose an industry.'),
  currency: selection(CURRENCY_OPTIONS, 'Choose a supported currency.'),
  country: selection(Object.keys(STATES_BY_COUNTRY), 'Choose a country.'),
  state: english(80, 'State / province').default(''),
  city: english(80, 'City').default(''),
  address: english(160, 'Address').default(''),
  description: english(300, 'Description').default(''),
  adminName: english(100, 'Full name')
    .refine((value) => letters(value) > 0, 'Must include letters.')
    .refine((value) => letters(value) >= 2, 'Full name must include at least 2 letters.')
    .regex(/^[A-Za-z '\-.]*$/, 'Use only letters, spaces, hyphens, apostrophes, and periods.'),
  adminEmail: english(190, 'Email').pipe(z.email('Enter a valid email address.')),
  adminPhone: companyPhone,
  adminDesignation: english(80, 'Designation').default(''),
}).refine(({ country, state }) => {
  const states = STATES_BY_COUNTRY[country]
  return !Object.hasOwn(STATES_BY_COUNTRY, country) ? !state : states.includes(state)
}, {
  path: ['state'],
  message: 'Choose a state or province for the selected country.',
})
export { createCompanyBody as createCompanySchema }
