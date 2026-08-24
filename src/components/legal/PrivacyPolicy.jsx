import Logo from '../common/Logo';

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)', color: 'var(--fg)' }}>
      <nav className="px-6 h-16 flex items-center" style={{ borderBottom: '1px solid var(--rule)' }}>
        <a href="/" className="flex items-center gap-2">
          <Logo height={26} style={{ color: 'var(--fg)' }} />
        </a>
      </nav>
      <div className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight mb-1">Privacy Policy</h1>
        <p className="text-sm mb-10" style={{ color: 'var(--fg-3)' }}>Last updated: August 25, 2026</p>

        <Section title="1. Information We Collect">
          <p>When you use Produlog, we may collect the following information:</p>
          <ul>
            <li><strong>Account information:</strong> Your email address and name when you create an account or sign in with Google.</li>
            <li><strong>Product data:</strong> The product information, catalog designs, images, and other content you create within the service.</li>
            <li><strong>Usage data:</strong> Basic analytics such as pages visited and features used to improve our service.</li>
          </ul>
        </Section>

        <Section title="2. How We Use Your Information">
          <p>We use your information to:</p>
          <ul>
            <li>Provide, maintain, and improve the Produlog service.</li>
            <li>Authenticate your identity and secure your account.</li>
            <li>Sync your data across devices via cloud storage.</li>
            <li>Communicate important updates about the service.</li>
          </ul>
        </Section>

        <Section title="3. Data Storage & Security">
          <p>Your data is stored securely using Supabase infrastructure with row-level security policies. We use industry-standard encryption for data in transit (TLS) and at rest. Your product data is private and only accessible to your authenticated account.</p>
        </Section>

        <Section title="4. Third-Party Services">
          <p>We rely on the following third-party sub-processors to run Produlog:</p>
          <ul>
            <li><strong>Supabase:</strong> Authentication, database, and file storage.</li>
            <li><strong>Cloudflare:</strong> Application hosting, content delivery, and PDF rendering of your catalogs.</li>
            <li><strong>Google:</strong> Optional sign-in via your Google account (OAuth).</li>
            <li><strong>Anthropic:</strong> Powers the in-app AI assistant and design/image analysis features. When you use these AI features, the relevant product data or images you submit are sent to Anthropic to generate a response.</li>
            <li><strong>OpenAI:</strong> Used for certain image-analysis features; images you submit to those features are sent to OpenAI to generate a response.</li>
            <li><strong>Resend:</strong> Delivery of transactional and account-related email.</li>
            <li><strong>Pixabay &amp; Unsplash:</strong> Stock-image search; your search queries are sent to these providers.</li>
            <li><strong>PostHog &amp; Google Analytics:</strong> Product and usage analytics to understand how the service is used and improve it.</li>
          </ul>
          <p>Each provider processes data under its own privacy policy. We only share what is necessary for the feature you are using.</p>
        </Section>

        <Section title="5. Data Retention">
          <p>We retain your data for as long as your account is active. You can delete your account and all associated data yourself at any time from your profile page — the deletion is immediate and permanent, and it removes your product data, catalogs, images, and account record. You may also contact us if you would prefer that we handle it for you.</p>
          <p>If you own a workspace that other people are still members of, self-service deletion is blocked rather than carried out, because removing the workspace would take their catalogs with it. Contact us and we will help you transfer or wind it down first.</p>
        </Section>

        <Section title="6. Your Rights">
          <p>You have the right to:</p>
          <ul>
            <li>Access the personal data we hold about you.</li>
            <li>Request correction of your data, or delete it yourself from your profile page.</li>
            <li>Export your product data at any time via the built-in CSV export.</li>
            <li>Withdraw consent for data processing.</li>
          </ul>
        </Section>

        <Section title="7. Cookies & Analytics">
          <p>We use essential cookies and local storage for authentication and session management. We also use product analytics (PostHog and Google Analytics) to understand how the service is used; these may set cookies or similar identifiers. We do not use advertising cookies and we do not sell your data.</p>
          <p>Analytics stay switched off until you actively allow them. On your first visit we ask, and nothing is captured unless you accept. You can change your mind by clearing this site&apos;s data in your browser, which makes the choice appear again.</p>
          <p>When you view a catalog through a shared link, we record anonymous viewing statistics for the link's owner: that the link was opened, which catalog pages were viewed, and a random per-visit identifier used only to count unique visits. We do not set tracking cookies on viewers, and we do not collect names, email addresses, or any other information identifying who viewed a shared catalog.</p>
        </Section>

        <Section title="8. Changes to This Policy">
          <p>We may update this privacy policy from time to time. We will notify you of any material changes by posting the new policy on this page with an updated date.</p>
        </Section>

        <Section title="9. Contact">
          <p>If you have any questions about this privacy policy, please contact us at <a href="mailto:hello@getprodulog.com" className="text-blue-600 hover:text-blue-700 underline">hello@getprodulog.com</a>.</p>
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold mb-3">{title}</h2>
      <div className="leading-relaxed space-y-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5" style={{ color: 'var(--fg-2)' }}>
        {children}
      </div>
    </section>
  )
}
