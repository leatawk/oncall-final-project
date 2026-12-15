// Site-wide settings. Fill in the social links and contact details when the
// real accounts exist: empty values are simply not shown in the footer.
export const site = {
  name: 'OnCall',
  tagline: 'Trusted professionals near you, ready when you need them.',
  contactEmail: 'hello@oncall.example', // replace with the real address before launch
  social: {
    instagram: '',
    facebook: '',
    linkedin: '',
  },
  // The area OnCall serves. Maps open on this whole area until a place is chosen
  // (no made-up "default" location), and the server rejects points outside it.
  serviceArea: {
    name: 'Lebanon',
    regionCode: 'lb',
    bounds: { south: 33.0, west: 35.05, north: 34.75, east: 36.7 },
  },
}
