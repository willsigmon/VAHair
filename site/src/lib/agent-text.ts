import { SALON, SALON_ADDRESS_LINE } from '@/lib/salon';
import { STYLISTS } from '@/lib/data/stylists';
import { FAQS } from '@/lib/data/faqs';
import { SERVICE_GROUPS } from '@/lib/data/services';

const formatTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return m ? `${hour}:${String(m).padStart(2, '0')} ${suffix}` : `${hour} ${suffix}`;
};

export const hoursLines = () => [
  ...SALON.hours.map((h) => `- ${h.day}: ${formatTime(h.opens)} to ${formatTime(h.closes)}`),
  `- ${SALON.hoursNote}`,
];

const stylistNames = () => STYLISTS.map((s) => s.fullName).join(', ');

const studioGuide = () => `# ${SALON.name}

> Independent hair salon in downtown ${SALON.address.city}, North Carolina.

- Address: ${SALON_ADDRESS_LINE}
- Phone: ${SALON.phoneDisplay}
- Email: ${SALON.email}
- Stylists: ${stylistNames()}

The studio offers haircuts, blow-dry styling, hair color, highlights, toning, selected hair treatments, eyebrow tinting, and facial waxing. Prices shown on the website are starting prices and may change after consultation.

For current appointment availability, use the booking page or call the salon.

## Preferred source pages
- [${SALON.name}](${SALON.url})
- [Book an appointment](${SALON.pages.book})
- [Services and starting prices](${SALON.pages.services})
- [Meet the stylists](${SALON.pages.about})
- [Hours and directions](${SALON.pages.contact})
- [Frequently asked questions](${SALON.pages.faq})`;

/** Short, link-first summary served at /llms.txt. */
export const llmsSummary = () => `${studioGuide()}
- [Full studio guide and published menu](${SALON.url}/llms-full.txt)
`;

/** Longer reference served at /llms-full.txt. Menu prices come from the same published data as /services. */
export const llmsFull = () => `${studioGuide()}

## Hours
${hoursLines().join('\n')}

## Stylists
${STYLISTS.map((s) => `- ${s.fullName}${s.experience ? ` (${s.experience})` : ''}`).join('\n')}

## Booking
- Choose a service, then a stylist and time.
- Or call or text ${SALON.phoneDisplay}.

## Published services and starting prices
Prices are subject to consultation and may differ from Acuity. Confirm the final price with your stylist.
${SERVICE_GROUPS.map((group) => `### ${group.name}\n${group.services.map((service) => `- ${service.name}: ${service.price}`).join('\n')}`).join('\n\n')}

## Frequently asked questions
${FAQS.map((f) => `### ${f.question}\n${f.answer}`).join('\n\n')}

## Location
${SALON_ADDRESS_LINE}.
[Directions](https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SALON_ADDRESS_LINE)})
`;
