export default function TermsOfService() {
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
        <h1 className="text-3xl font-semibold tracking-tight mb-1">Terms of Service</h1>
        <p className="text-sm text-gray-400 mb-10">Last updated: March 23, 2026</p>

        <Section title="1. Acceptance of Terms">
          <p>By accessing or using Produlog ("the Service"), you agree to be bound by these Terms of Service. If you do not agree, please do not use the Service.</p>
        </Section>

        <Section title="2. Description of Service">
          <p>Produlog is a web-based product data management and catalog creation tool. The Service allows you to organize product information, create branded catalogs, manage images, and export or share your catalogs.</p>
        </Section>

        <Section title="3. User Accounts">
          <ul>
            <li>You must provide accurate information when creating an account.</li>
            <li>You are responsible for maintaining the security of your account credentials.</li>
            <li>You are responsible for all activity that occurs under your account.</li>
            <li>You must be at least 16 years of age to use the Service.</li>
          </ul>
        </Section>

        <Section title="4. Your Content">
          <p>You retain full ownership of all product data, images, catalog designs, and other content you create or upload to Produlog. We do not claim any intellectual property rights over your content.</p>
          <p>You grant us a limited license to store, process, and display your content solely for the purpose of providing the Service to you.</p>
        </Section>

        <Section title="5. Acceptable Use">
          <p>You agree not to:</p>
          <ul>
            <li>Use the Service for any illegal purpose or in violation of any applicable laws.</li>
            <li>Upload content that infringes on intellectual property rights of others.</li>
            <li>Attempt to gain unauthorized access to the Service or its systems.</li>
            <li>Interfere with or disrupt the Service or its infrastructure.</li>
            <li>Use the Service to distribute malware or harmful content.</li>
          </ul>
        </Section>

        <Section title="6. Service Availability">
          <p>We strive to maintain high availability but do not guarantee uninterrupted access. The Service may be temporarily unavailable due to maintenance, updates, or circumstances beyond our control. We are not liable for any loss resulting from service interruptions.</p>
        </Section>

        <Section title="7. Data & Privacy">
          <p>Your use of the Service is also governed by our <a href="/privacy-policy" className="text-indigo-600 hover:text-indigo-700 underline">Privacy Policy</a>, which describes how we collect, use, and protect your data.</p>
        </Section>

        <Section title="8. Termination">
          <p>You may stop using the Service and delete your account at any time. We reserve the right to suspend or terminate accounts that violate these terms, with notice when reasonably possible.</p>
        </Section>

        <Section title="9. Limitation of Liability">
          <p>To the maximum extent permitted by law, Produlog and its operators shall not be liable for any indirect, incidental, special, or consequential damages arising from your use of the Service. Our total liability shall not exceed the amount you have paid for the Service in the twelve months preceding the claim.</p>
        </Section>

        <Section title="10. Changes to Terms">
          <p>We may modify these terms from time to time. We will notify users of material changes by updating the date at the top of this page. Continued use of the Service after changes constitutes acceptance of the revised terms.</p>
        </Section>

        <Section title="11. Governing Law">
          <p>These terms are governed by the laws of Sweden. Any disputes shall be resolved in the courts of Sweden.</p>
        </Section>

        <Section title="12. Contact">
          <p>If you have any questions about these terms, please contact us at <a href="mailto:legal@getprodulog.com" className="text-indigo-600 hover:text-indigo-700 underline">legal@getprodulog.com</a>.</p>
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
