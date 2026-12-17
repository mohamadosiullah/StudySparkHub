import { Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { Mail, MapPin, GraduationCap, Code } from "lucide-react";
import logo from "@/assets/logo.jpeg";
import founderPhoto from "@/assets/founder-photo.jpg";
import { getSiteSettings } from "@/integrations/supabase/db";
import type { SiteSettingsItem } from "@/integrations/supabase/domainTypes";

const Footer = () => {
  const [info, setInfo] = useState<SiteSettingsItem | null>(null);
  const location = useLocation();

  useEffect(() => {
    getSiteSettings().then((data) => {
      if (data) setInfo(data);
    });
  }, []);

  if (location.pathname === "/admin" || location.pathname === "/dashboard") {
    return null;
  }

  const websiteName = info?.website_name || "StudySpark";
  const copyrightYear = info?.copyright_year || String(new Date().getFullYear());
  const copyrightText = info?.copyright_text || "All rights reserved.";
  const name = info?.founder_name || "Mohamad Osiullah";
  const photo = info?.founder_photo_url || founderPhoto;
  const institution = info?.founder_institution || "Class 12 — NSS (NIST), Lainchaur";
  const address = info?.founder_address || "Kathmandu, Nepal";
  const email = info?.founder_email || "mdasiullah195@gmail.com";

  return (
    <footer className="gradient-navy text-primary-foreground">
      <div className="section-container py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link to="/" className="mb-4 flex items-center gap-2">
              <img src={logo} alt={websiteName} className="h-9 w-9 rounded-lg object-contain" />
              <span className="font-heading text-xl font-bold">{websiteName}</span>
            </Link>
            <p className="text-sm leading-relaxed opacity-70">
              Empowering all students with high-quality notes, important questions, and curated study resources.
            </p>
          </div>
          <div>
            <h4 className="mb-4 font-heading text-sm font-semibold uppercase tracking-wider opacity-60">Quick Links</h4>
            <ul className="space-y-2.5">
              {[
                { name: "Home", path: "/" },
                { name: "Leaderboard", path: "/leaderboard" },
                { name: "Important Questions", path: "/important-questions" },
                { name: "Upload Notes", path: "/upload-notes" },
                { name: "Reviews", path: "/reviews" },
                { name: "Contact", path: "/contact" }
              ].map((item) => (
                <li key={item.name}>
                  <Link to={item.path} className="text-sm opacity-70 transition-opacity hover:opacity-100">
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="mb-4 font-heading text-sm font-semibold uppercase tracking-wider opacity-60">Legal & Policies</h4>
            <ul className="space-y-2.5">
              {[
                { name: "Terms & Conditions", path: "/terms" },
                { name: "Privacy Policy", path: "/privacy" },
                { name: "Peer Chat", path: "/chat" },
                { name: "Student Reviews", path: "/reviews" },
                { name: "Contact Support", path: "/contact" },
              ].map((item) => (
                <li key={item.name}>
                  <Link to={item.path} className="text-sm opacity-70 transition-opacity hover:opacity-100">
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="mb-4 font-heading text-sm font-semibold uppercase tracking-wider opacity-60">About the Founder</h4>
            <div className="flex items-start gap-3">
              <img src={photo} alt={name} className="h-16 w-16 rounded-full object-cover border-2 border-primary-foreground/20" />
              <div className="space-y-1.5">
                <p className="font-medium text-sm">{name}</p>
                <p className="flex items-center gap-1.5 text-xs opacity-70">
                  <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                  {institution}
                </p>
              </div>
            </div>
            <ul className="mt-4 space-y-2">
              <li className="flex items-center gap-2 text-sm opacity-70">
                <Mail className="h-4 w-4 shrink-0" />
                {email}
              </li>
              <li className="flex items-start gap-2 text-sm opacity-70">
                <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
                {address}
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-12 border-t border-primary-foreground/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs opacity-70">
          <p>© {copyrightYear} {websiteName}. {copyrightText}</p>
          <div className="flex items-center gap-4">
            <Link to="/terms" className="hover:opacity-100 transition-opacity">
              Terms & Conditions
            </Link>
            <span>•</span>
            <Link to="/privacy" className="hover:opacity-100 transition-opacity">
              Privacy Policy
            </Link>
          </div>
          <p className="flex items-center justify-center gap-1.5 opacity-80">
            <Code className="h-3 w-3" /> Developed by Mohammad Osiullah
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
