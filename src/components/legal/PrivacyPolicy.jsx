export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-white">
      <nav className="border-b border-gray-100 px-6 h-16 flex items-center">
        <a href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">P</span>
          </div>
          <span className="text-xl font-semibold tracking-tight">Produlog</span>
        </a>
      </nav>
      <div className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight mb-1">Privacy Policy</h1>
        <p className="text-sm text-gray-400 mb-10">Last updated: March 23, 2026</p>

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
          <p>We use the following third-party services:</p>
          <ul>
            <li><strong>Supabase:</strong> Authentication and database hosting.</li>
            <li><strong>Google OAuth:</strong> Optional sign-in via your Google account.</li>
            <li><strong>Vercel:</strong> Application hosting and delivery.</li>
          </ul>
          <p>These providers have their own privacy policies governing how they handle your data.</p>
        </Section>

        <Section title="5. Data Retention">
          <p>We retain your data for as long as your account is active. You may request deletion of your account and associated data at any time by contacting us.</p>
        </Section>

        <Section title="6. Your Rights">
          <p>You have the right to:</p>
          <ul>
            <li>Access the personal data we hold about you.</li>
            <li>Request correction or deletion of your data.</li>
            <li>Export your product data at any time via the built-in CSV export.</li>
            <li>Withdraw consent for data processing.</li>
          </ul>
        </Section>

        <Section title="7. Cookies">
          <p>We use essential cookies for authentication and session management. We do not use third-party tracking cookies or advertising cookies.</p>
        </Section>

        <Section title="8. Changes to This Policy">
          <p>We may update this privacy policy from time to time. We will notify you of any material changes by posting the new policy on this page with an updated date.</p>
        </Section>

        <Section title="9. Contact">
          <p>If you have any questions about this privacy policy, please contact us at <a href="mailto:privacy@getprodulog.com" className="text-indigo-600 hover:text-indigo-700 underline">privacy@getprodulog.com</a>.</p>
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold mb-3">{title}</h2>
      <div className="text-gray-600 leading-relaxed space-y-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_li]:text-gray-600">
        {children}
      </div>
    </section>
  )
}
