import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { DEFAULT_DESCRIPTION, pageMetadata } from '@/lib/seo';
import { getHomepageStylists } from '@/lib/data/stylists';
import { SALON } from '@/lib/salon';
import PriceList from '@/components/PriceList';
import ReviewsCarousel from '@/components/ReviewsCarousel';

export const metadata: Metadata = pageMetadata(
  'Virginia Page & Co. Hair Studio | Rolesville, NC Hair Salon',
  '/',
  DEFAULT_DESCRIPTION,
  { animatedShare: true }
);

export default function HomePage() {
  // Use centralized stylist data
  const stylists = getHomepageStylists();

  return (
    <>
      {/* Hero Section - Full Viewport */}
      <section className="home-hero relative flex items-center justify-center">
        {/* Background */}
        <div className="absolute inset-0">
          <Image
            src="/images/hero-2800.jpg"
            alt="Long blonde hair styled in loose waves"
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 hero-overlay" />
        </div>

        {/* Content */}
        <div className="hero-copy relative z-10 text-center px-6 max-w-5xl">
          <p className="hero-place tracking-widest uppercase mb-6 hero-text-shadow">
            Hair studio in Rolesville, NC
          </p>
          <h1 className="display-xl mb-6 hero-text-shadow leading-[0.9]" style={{ fontFamily: 'var(--font-display)' }}>
            <span className="italic font-light">If it makes you</span><br />
            <span className="font-medium">feel beautiful</span>
          </h1>
          <p className="text-4xl md:text-6xl font-light tracking-wide mb-12" style={{ fontFamily: 'var(--font-display)' }}>
            <span className="hero-signoff">Do it.</span>
          </p>
          <div className="flex flex-col items-center">
            <Link href="/book" className="btn btn-cream text-base px-8 py-4">
              Book Now
            </Link>
            <Link href="/services" className="hero-link hero-text-shadow">
              See services and prices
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
                src="/images/salon-styling.jpg"
                alt="A stylist in a cream linen dress blow-dries a client's hair in a bright salon with gold pendant lights and dried flowers"
                fill
                sizes="(min-width: 1024px) 50vw, 78vw"
                className="object-cover object-[center_60%]"
              />
            </div>
            <figcaption className="hand-note">Rolesville, NC</figcaption>
          </figure>

          <div className="menu-card">
            <span className="eyebrow">Our Services</span>
            <h2 className="display-md mb-4">Crafted with care, tailored to you</h2>
            <p className="text-[var(--color-taupe)] text-lg mb-10">
              Starting prices. Your stylist confirms the final price at your consultation.
            </p>

            <PriceList
              className="price-list-lg"
              items={[
                { href: '/services#haircuts', name: 'Haircuts', detail: 'Cuts and styling', price: 'From $25+' },
                { href: '/services#color', name: 'Hair Color', detail: 'Color, highlights & toning', price: 'From $75+' },
                { href: '/services#extras', name: 'Finishing Touches', detail: 'Brow tinting & facial waxing', price: 'From $20' },
              ]}
            />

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
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className={`object-cover ${stylist.imagePosition ?? ''}`.trim()}
                  />
                </div>
                <div className="stylist-caption">
                  <h3>{stylist.name}</h3>
                  <p className="stylist-summary">
                    {[stylist.specialty, stylist.experience].filter(Boolean).join(' · ')}
                    {stylist.note && <small>{stylist.note}</small>}
                  </p>
                  <a
                    href={stylist.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Book appointment with ${stylist.name} (opens in new window)`}
                    className="btn btn-outline stylist-book"
                  >
                    Book with {stylist.name}
                  </a>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-10">
            <Link href="/about" className="text-link">Meet the stylists</Link>
          </p>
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
                <a href={`tel:${SALON.phoneE164}`} className="flex items-center min-h-11 text-xl hover:text-[var(--color-gold)] transition-colors">
                  {SALON.phoneDisplay}
                </a>
                <a href={`mailto:${SALON.email}`} className="flex items-center min-h-11 text-xl hover:text-[var(--color-gold)] transition-colors">
                  {SALON.email}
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
            <a href="https://instagram.com/vahairco" target="_blank" rel="noopener noreferrer" className="btn btn-outline" aria-label="Follow Virginia Page & Co. on Instagram (opens in new window)">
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
            Ready to book?
          </h2>
          <p className="text-xl text-[var(--color-taupe)] mb-12 max-w-xl mx-auto">
            Choose your stylist and time online, or call or text the studio.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/book" className="btn btn-primary text-base px-10 py-4">
              Book Your Appointment
            </Link>
            <a href={`tel:${SALON.phoneE164}`} className="btn btn-outline text-base px-10 py-4">
              Call {SALON.phoneDisplay}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
