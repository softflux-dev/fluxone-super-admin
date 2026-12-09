// Mock seed data — UI only, no backend. "Now" is pinned so dates stay stable.
export const NOW = '2026-12-09T09:30:00'

export const INDUSTRIES = ['Retail', 'F&B', 'Pharmacy', 'Electronics', 'Other']

// Same cascade as the Sprintexa/MVP account dialog: Country → State/Province → City
export const COUNTRIES = [
  {
    iso: 'PK', name: 'Pakistan', dial: '+92',
    states: {
      Punjab: ['Lahore', 'Rawalpindi', 'Faisalabad', 'Multan', 'Gujranwala', 'Sialkot'],
      Sindh: ['Karachi', 'Hyderabad', 'Sukkur'],
      'Khyber Pakhtunkhwa': ['Peshawar', 'Abbottabad', 'Mardan'],
      Balochistan: ['Quetta', 'Gwadar'],
      'Islamabad Capital Territory': ['Islamabad'],
    },
  },
  { iso: 'AE', name: 'UAE', dial: '+971', states: { Dubai: ['Dubai'], 'Abu Dhabi': ['Abu Dhabi', 'Al Ain'], Sharjah: ['Sharjah'] } },
  { iso: 'SA', name: 'Saudi Arabia', dial: '+966', states: { 'Riyadh Region': ['Riyadh'], 'Makkah Region': ['Jeddah', 'Makkah'], 'Eastern Province': ['Dammam', 'Khobar'] } },
  { iso: 'GB', name: 'United Kingdom', dial: '+44', states: { England: ['London', 'Manchester', 'Birmingham'], Scotland: ['Edinburgh', 'Glasgow'] } },
  { iso: 'US', name: 'United States', dial: '+1', states: { California: ['Los Angeles', 'San Francisco'], Texas: ['Houston', 'Dallas'], 'New York': ['New York City'] } },
  { iso: 'IN', name: 'India', dial: '+91', states: { Maharashtra: ['Mumbai', 'Pune'], Delhi: ['New Delhi'] } },
]

// Currency is chosen by the Super Admin per company (Company Admins cannot change it).
// Only currencies the platform supports. A country can suggest one; the Super Admin always decides.
export const CURRENCIES = ['PKR', 'USD', 'EUR', 'GBP', 'SAR']
export const CURRENCY_BY_COUNTRY = { Pakistan: 'PKR', 'Saudi Arabia': 'SAR', 'United Kingdom': 'GBP', 'United States': 'USD' }
export const FIELD_LABEL = { currency: 'Currency', name: 'Name', email: 'Email', designation: 'Designation', phone: 'Phone Number', image: 'Profile Image' }
export const SA_NAME = 'Super Admin'

export const seedProfile = {
  name: SA_NAME,
  email: 'superadmin@fluxone.example',
  designation: 'Platform Administrator',
  phone: '+923001112233',
  image: null,
}

