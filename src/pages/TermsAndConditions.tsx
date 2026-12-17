import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Shield, FileText, CheckCircle2, AlertCircle, BookOpen, Scale, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";

const TermsAndConditions = () => {
  return (
    <div className="min-h-screen py-10 bg-background">
      <Helmet>
        <title>Terms & Conditions — StudySpark</title>
        <meta
          name="description"
          content="Terms and Conditions governing the use of StudySpark, educational notes uploads, community sharing, and academic resources."
        />
      </Helmet>

      <div className="section-container max-w-4xl">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>

        {/* Header */}
        <div className="mb-10 text-center sm:text-left border-b border-border pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-semibold mb-3">
            <Scale className="h-3.5 w-3.5" /> Legal Agreement
          </div>
          <h1 className="font-heading text-3xl font-bold text-foreground sm:text-4xl">
            Terms & <span className="text-gradient">Conditions</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Effective Date: September 18, 2026 • Last Updated: September 2026
          </p>
        </div>

        {/* Content Container */}
        <div className="space-y-8 text-sm text-foreground/90 leading-relaxed">
          {/* Welcome Intro */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
            <h2 className="font-heading text-lg font-bold text-foreground mb-3 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-accent" /> 1. Acceptance of Terms
            </h2>
            <p className="text-muted-foreground mb-3">
              Welcome to <strong>StudySpark</strong> (accessible via our web portal and applications). By accessing, browsing, registering an account, or uploading study materials to StudySpark, you agree to comply with and be bound by these Terms and Conditions.
            </p>
            <p className="text-muted-foreground">
              If you do not agree with any part of these terms, please discontinue using StudySpark immediately. These terms apply to all visitors, registered students, contributors, and administrative users.
            </p>
          </div>

          {/* Academic Mission & Educational Purpose */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
            <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
              <FileText className="h-5 w-5 text-accent" /> 2. Educational Purpose & Note Sharing Guidelines
            </h2>
            <p className="text-muted-foreground">
              StudySpark is dedicated to free, accessible peer-to-peer educational support for students across Class 1 through Higher Education (Undergraduate, Postgraduate, and Competitive Examinations).
            </p>
            <div className="rounded-xl bg-secondary/40 p-4 space-y-2 mt-2">
              <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider">Permitted Submissions:</h4>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                  <span>Original student handwritten notes, lecture summaries, and formula sheets.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                  <span>Self-prepared exam revision guides, diagrams, solved textbook exercises, and lab reports.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                  <span>Public domain curriculum outlines, model questions, and educational notes.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Prohibited Content & Academic Integrity */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
            <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" /> 3. Prohibited Content & Copyright Compliance
            </h2>
            <p className="text-muted-foreground">
              We strictly enforce intellectual property rights and academic honesty. You agree NOT to upload:
            </p>
            <ul className="list-disc list-inside space-y-1.5 text-xs text-muted-foreground pl-2">
              <li>Pirated commercial textbooks or paid copyrighted publications without explicit authorization.</li>
              <li>Unauthorized test bank dumps, confidential live examination papers, or cheating material.</li>
              <li>Malicious software, corrupted documents, phishing links, or unauthorized advertisements.</li>
              <li>Defamatory, offensive, abusive, or inappropriate non-educational materials.</li>
            </ul>
            <p className="text-xs text-muted-foreground italic pt-2">
              Note: All uploaded materials undergo administrative review and approval before being published live to the global library.
            </p>
          </div>

          {/* User Accounts & Responsibilities */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
            <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
              <Shield className="h-5 w-5 text-accent" /> 4. User Accounts & Security
            </h2>
            <p className="text-muted-foreground">
              When creating an account on StudySpark, you must provide accurate information (such as your name, email, and educational grade). You are solely responsible for maintaining the confidentiality of your credentials and account actions.
            </p>
            <p className="text-muted-foreground text-xs">
              StudySpark reserves the right to suspend, terminate, or block accounts that violate community safety rules or upload unauthorized content.
            </p>
          </div>

          {/* Intellectual Property & License */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
            <h2 className="font-heading text-lg font-bold text-foreground">5. Intellectual Property Rights</h2>
            <p className="text-muted-foreground">
              The content you create and upload remains your intellectual property. By uploading to StudySpark, you grant StudySpark a non-exclusive, worldwide, royalty-free license to display, index, distribute, and format your notes for non-commercial educational purposes.
            </p>
          </div>

          {/* Disclaimer of Warranties */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
            <h2 className="font-heading text-lg font-bold text-foreground">6. Disclaimer & Limitation of Liability</h2>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Study materials provided on StudySpark are provided on an "as is" and "as available" basis for reference purposes. While our team reviews contributions, StudySpark does not guarantee that notes are completely error-free or exhaustive. We are not liable for academic outcomes, exam results, or technical interruptions.
            </p>
          </div>

          {/* Contact Information */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-accent/5 border-accent/20">
            <div>
              <h3 className="font-heading text-base font-bold text-foreground">Questions or DMCA Takedown Requests?</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                If you believe your copyrighted material has been erroneously uploaded, contact us immediately.
              </p>
            </div>
            <Link to="/contact">
              <Button size="sm" className="gradient-spark text-spark-foreground border-0 text-xs gap-1.5 shadow-xs">
                <Mail className="h-3.5 w-3.5" /> Contact Administration
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TermsAndConditions;
