import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { DEFAULT_DESCRIPTION, pageMetadata, SITE_NAME, SITE_URL } from '@/lib/seo';
import { SALON } from '@/lib/salon';
import { getHomepageStylists } from '@/lib/data/stylists';
import PriceList from '@/components/PriceList';
import ReviewsCarousel from '@/components/ReviewsCarousel';

export const metadata: Metadata = pageMetadata(
  'Virginia Page & Co. Hair Studio | Rolesville, NC Hair Salon',
  '/',
  DEFAULT_DESCRIPTION,
  { animatedShare: true }
);

const heroImage = '/images/hero-2800.jpg';
const menuImage = '/images/salon-styling.jpg';
const featuredServices = [
  { href: '/services#haircuts', name: 'Haircuts', detail: 'Cuts and styling', price: 'From $25+' },
  { href: '/services#color', name: 'Hair Color', detail: 'Color, highlights & toning', price: 'From $75+' },
  { href: '/services#extras', name: 'Finishing Touches', detail: 'Brow tinting & facial waxing', price: 'From $20' },
];

// Keep the salon and website graph with the photos, service menu and hours it describes.
const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': ['HairSalon', 'LocalBusiness'],
      '@id': `${SITE_URL}/#salon`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/images/logo-header.png`,
      image: [`${SITE_URL}${heroImage}`, `${SITE_URL}${menuImage}`],
      description: DEFAULT_DESCRIPTION,
      telephone: SALON.phoneE164,
      email: SALON.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: SALON.address.street,
        addressLocality: SALON.address.city,
        addressRegion: SALON.address.region,
        postalCode: SALON.address.postalCode,
        addressCountry: SALON.address.country,
      },
      geo: { '@type': 'GeoCoordinates', ...SALON.geo },
      sameAs: SALON.social,
      openingHoursSpecification: SALON.hours.map(({ day, opens, closes }) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: day,
        opens,
        closes,
      })),
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Our Services',
        url: SALON.pages.services,
        itemListElement: featuredServices.map(({ name, href }) => ({
          '@type': 'OfferCatalog',
          name,
          url: `${SITE_URL}${href}`,
        })),
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: DEFAULT_DESCRIPTION,
      publisher: { '@id': `${SITE_URL}/#salon` },
      inLanguage: 'en-US',
    },
  ],
};

export default function HomePage() {
  // Use centralized stylist data
  const stylists = getHomepageStylists();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />

      {/* Hero Section - Full Viewport */}
      <section className="home-hero relative flex items-center justify-center">
        {/* Background */}
        <div className="absolute inset-0">
          <Image
            src={heroImage}
            alt="Long blonde hair styled in loose waves"
            fill
            preload
            fetchPriority="high"
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 hero-overlay" />
        </div>

        {/* Content */}
        <div className="hero-copy relative z-10 text-center px-6 max-w-5xl">
          <p className="text-lg md:text-xl tracking-widest uppercase mb-6 hero-text-shadow">
            Rolesville, NC
          </p>
          <h1 className="display-xl mb-6 hero-text-shadow leading-[0.9]" style={{ fontFamily: 'var(--font-display)' }}>
            <span className="italic font-light">If it makes you</span><br />
            <span className="font-medium">feel beautiful</span>
          </h1>
          <p className="text-4xl md:text-6xl font-light tracking-wide mb-12" style={{ fontFamily: 'var(--font-display)' }}>
            <span className="hero-signoff">Do it.</span>
          </p>
          <div>
            <Link href="/book" className="btn btn-primary btn-hero-cta bg-[var(--color-cream)] text-[var(--color-charcoal)] border-[var(--color-cream)] hover:bg-[var(--color-gold)] hover:border-[var(--color-gold)] text-base px-8 py-4">
              Book Now
            </Link>
          </div>
        </div>
      </section>

      {/* Social Proof: a single printed line, not a stat grid */}
      <section className="proof-line bg-[var(--color-charcoal)] text-[var(--color-cream)] px-6">
        <p className="max-w-6xl mx-auto">
          <span><strong>40<span className="text-[var(--color-gold)]">+</span></strong> Years Combined Experience</span>
          <span><strong>3</strong> Expert Stylists</span>
          <span>Downtown Rolesville</span>
        </p>
      </section>

      {/* Services: a printed price card beside a photograph */}
      <section className="home-menu py-32 px-6 bg-[var(--color-cream-dark)]">
        <div className="home-menu-grid max-w-6xl mx-auto" data-reveal>
          <figure className="home-menu-photo">
            <div className="relative aspect-[4/5] overflow-hidden">
              <Image
                src={menuImage}
                alt="A stylist in a cream linen dress blow-dries a client's hair in a bright salon with gold pendant lights and dried flowers"
                fill
                sizes="(min-width: 1024px) min(50vw - 24px, 576px), calc((100vw - 48px) * 0.78)"
                className="object-cover object-[center_60%]"
              />
            </div>
            <figcaption className="hand-note">Rolesville, NC</figcaption>
          </figure>

          <div className="menu-card">
            <span className="eyebrow">Our Services</span>
            <h2 className="display-md mb-4">Crafted with care, tailored to you</h2>
            <p className="text-[var(--color-taupe)] text-lg mb-10">
              From precision cuts to stunning color transformations
            </p>

            <PriceList className="price-list-lg" items={featuredServices} />

            <Link href="/services" className="btn btn-outline mt-12">
              View Full Menu
            </Link>
          </div>
        </div>
      </section>

      {/* Stylists: three equal portraits, names set beneath like a program */}
      <section className="py-32 px-6">
        <div className="max-w-7xl mx-auto">
          <h2 className="display-md mb-16 lg:mb-20">Book with your stylist</h2>
          <div className="stylist-row">
            {stylists.map((stylist) => (
              <article key={stylist.id} className="stylist-portrait">
                <div className="stylist-photo relative">
                  <Image
                    src={stylist.image}
                    alt={`Portrait of ${stylist.fullName}`}
                    fill
                    sizes="(min-width: 768px) min(33vw, 400px), min(100vw - 48px, 416px)"
                    className={`object-cover ${stylist.imagePosition ?? ''}`.trim()}
                  />
                </div>
                <div className="stylist-caption">
                  <h3>{stylist.name}</h3>
                  <a
                    href={stylist.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Book with ${stylist.name} (opens in new window)`}
                    className="btn btn-outline stylist-book"
                  >
                    Book with {stylist.name}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Reviews: real client reviews, quoted verbatim from Google and Yelp */}
      <section className="py-32 px-6 bg-[var(--color-cream-dark)]">
        <div data-reveal>
          <ReviewsCarousel />
        </div>
      </section>

      {/* Hours & Location */}
      <section className="py-32 px-6 bg-[var(--color-charcoal)] text-[var(--color-cream)]">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-[1.15fr_1fr] gap-16 lg:gap-24">
            {/* Hours */}
            <div data-reveal>
              <span className="eyebrow text-[var(--color-gold)]">Hours</span>
              <h2 className="display-md mb-12">When to find us</h2>

              <PriceList
                className="price-list-dark text-lg"
                items={[
                  { name: 'Monday', price: 'Closed' },
                  { name: 'Tuesday', price: '9:30 AM – 5:00 PM' },
                  { name: 'Wednesday', price: '9:30 AM – 5:00 PM' },
                  { name: 'Thursday', price: '9:30 AM – 4:00 PM' },
                  { name: 'Friday', price: '9:30 AM – 2:00 PM' },
                  { name: 'Saturday', price: '9 AM – 5 PM', detail: 'Alternating weeks' },
                  { name: 'Sunday', price: 'Closed' },
                ]}
              />
            </div>

            {/* Location */}
            <div className="lg:pt-24" data-reveal>
              <span className="eyebrow text-[var(--color-gold)]">Location</span>
              <h2 className="display-md mb-12">Where to find us</h2>

              <address className="not-italic text-xl text-[var(--color-cream)]/80 mb-8 leading-relaxed">
                104 South Main Street<br />
                Rolesville, NC 27571
              </address>

              <div className="space-y-4 mb-10">
                <a href="tel:9196718353" className="flex items-center min-h-11 text-xl hover:text-[var(--color-gold)] transition-colors">
                  (919) 671-8353
                </a>
                <a href="mailto:vacohairstudio@gmail.com" className="flex items-center min-h-11 text-xl hover:text-[var(--color-gold)] transition-colors">
                  vacohairstudio@gmail.com
                </a>
              </div>

              <a
                href="https://www.google.com/maps/search/?api=1&query=104+South+Main+Street+Rolesville+NC+27571"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Get directions to Virginia Page & Co. on Google Maps (opens in new window)"
                className="btn btn-outline btn-outline-directions-on-dark"
              >
                Get Directions
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Feathered Editorial Seam */}
      <div className="scene-band" aria-hidden="true" />

      {/* Instagram Section */}
      <section className="py-24 px-6 bg-[var(--color-cream-dark)]">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto mb-16" data-reveal>
            <span className="text-xs tracking-widest uppercase text-[var(--color-gold-dark)] mb-4 block">Follow Along</span>
            <h2 className="display-md mb-6" style={{ fontFamily: 'var(--font-display)' }}>
              @vahairco
            </h2>
            <p className="text-[var(--color-taupe)] text-lg">
              See our latest work and get inspired for your next look
            </p>
          </div>

          <div className="text-center">
            <a href="https://instagram.com/vahairco" target="_blank" rel="noopener noreferrer" className="btn btn-outline" aria-label="Follow on Instagram (opens in new window)">
              Follow on Instagram
            </a>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="cta-sunlight-band py-32 px-6 text-center relative overflow-hidden">
        <div className="max-w-3xl mx-auto relative" data-reveal>
          <div className="divider mx-auto mb-8" />
          <h2 className="display-lg mb-8 text-balance" style={{ fontFamily: 'var(--font-display)' }}>
            Ready for your transformation?
          </h2>
          <p className="text-xl text-[var(--color-taupe)] mb-12 max-w-xl mx-auto">
            Book your appointment today and let us help you feel beautiful.
          </p>
          <Link href="/book" className="btn btn-primary text-base px-10 py-4">
            Book Your Appointment
          </Link>
        </div>
      </section>
    </>
  );
}
