import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, ShieldCheck, Lock, Eye, Database, UserCheck, Server, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";

const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen py-10 bg-background">
      <Helmet>
        <title>Privacy Policy — StudySpark</title>
        <meta
          name="description"
          content="Privacy Policy for StudySpark. Learn how we collect, protect, and handle your student account data, uploaded notes, and messages."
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
            <ShieldCheck className="h-3.5 w-3.5" /> Privacy & Security Commitment
          </div>
          <h1 className="font-heading text-3xl font-bold text-foreground sm:text-4xl">
            Privacy <span className="text-gradient">Policy</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Effective Date: September 18, 2026 • Last Updated: September 2026
          </p>
        </div>

        {/* Policy Sections */}
        <div className="space-y-8 text-sm text-foreground/90 leading-relaxed">
          {/* Introduction */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
            <h2 className="font-heading text-lg font-bold text-foreground mb-3 flex items-center gap-2">
              <Lock className="h-5 w-5 text-accent" /> 1. Overview & Commitment to Student Privacy
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              At <strong>StudySpark</strong>, student safety and data privacy are core principles. This Privacy Policy details the types of personal information we collect, how it is stored and protected, and the choices you have regarding your study data.
            </p>
          </div>

          {/* Information We Collect */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-4">
            <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
              <Database className="h-5 w-5 text-accent" /> 2. Information We Collect
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="p-3.5 rounded-xl bg-secondary/30 border border-border/50 space-y-1.5">
                <h4 className="font-bold text-foreground flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-accent" /> Account Information
                </h4>
                <p className="text-muted-foreground">
                  When you register, we collect your email address, full name, chosen grade/educational level (e.g. Class 11, Bachelor, etc.), and optional profile photo.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-secondary/30 border border-border/50 space-y-1.5">
                <h4 className="font-bold text-foreground flex items-center gap-1.5">
                  <Eye className="h-4 w-4 text-accent" /> Uploaded Notes & Content
                </h4>
                <p className="text-muted-foreground">
                  Study files, PDF links, subject classifications, chapter topics, and questions submitted for academic reference.
                </p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              We do <strong>not</strong> sell, rent, or trade your personal information to third-party advertisers or data brokers.
            </p>
          </div>

          {/* How We Use Your Data */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
            <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
              <Server className="h-5 w-5 text-accent" /> 3. How We Use Your Information
            </h2>
            <ul className="list-disc list-inside space-y-1.5 text-xs text-muted-foreground pl-2">
              <li>To provide, personalize, and organize your study library and favorites.</li>
              <li>To display author attributions on community-contributed educational materials.</li>
              <li>To enable secure peer study chats and messaging when requested.</li>
              <li>To prevent unauthorized uploads, spam, abuse, and maintain platform security.</li>
            </ul>
          </div>

          {/* Data Storage & Security */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
            <h2 className="font-heading text-lg font-bold text-foreground">4. Storage & Security Measures</h2>
            <p className="text-muted-foreground text-xs leading-relaxed">
              We employ industry-standard encryption, role-based access control, and secure cloud authentication provided by Google Cloud Firebase infrastructure. Your passwords are never stored in plain text and are securely hashed.
            </p>
          </div>

          {/* Student Rights & Account Deletion */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-3">
            <h2 className="font-heading text-lg font-bold text-foreground">5. Your Privacy Rights & Controls</h2>
            <p className="text-muted-foreground text-xs leading-relaxed">
              You can view, edit, update, or remove your personal profile information, notes, and study bookmarks at any time from your <strong>User Dashboard</strong>. You can also request complete account and data removal by contacting our administrative team.
            </p>
          </div>

          {/* Contact Support */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-accent/5 border-accent/20">
            <div>
              <h3 className="font-heading text-base font-bold text-foreground">Privacy Questions or Requests?</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                For any data inquiries or privacy concerns, feel free to get in touch.
              </p>
            </div>
            <Link to="/contact">
              <Button size="sm" className="gradient-spark text-spark-foreground border-0 text-xs gap-1.5 shadow-xs">
                <Mail className="h-3.5 w-3.5" /> Contact Privacy Team
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
