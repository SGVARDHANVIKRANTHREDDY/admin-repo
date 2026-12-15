import React, { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Headphones,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
} from "lucide-react";
import { DESIGN_IMAGES } from "../assets/designImages";
import { SafeImage } from "../components/SafeImage";
import { fetchPublicFaqs, PublicFaq } from "../services/publicProjectsService";
import { publicSupabase } from "../lib/supabase";

interface ContactSupportPageProps {
  onToast: (title: string, description?: string) => void;
}

export const ContactSupportPage: React.FC<ContactSupportPageProps> = ({ onToast }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [message, setMessage] = useState("");
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);
  const [faqs, setFaqs] = useState<PublicFaq[]>([]);
  const [faqUnavailable, setFaqUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetchPublicFaqs()
      .then((rows) => {
        if (!cancelled) setFaqs(rows);
      })
      .catch(() => {
        if (!cancelled) setFaqUnavailable(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      onToast("Missing message", "Please enter your support request.");
      return;
    }
    void (async () => {
      if (!publicSupabase) {
        onToast("Support unavailable", "Supabase is not configured.");
        return;
      }
      const { data: sessionData, error: sessionError } = await publicSupabase.auth.getSession();
      if (sessionError) {
        onToast("Support unavailable", "Your session could not be verified.");
        return;
      }
      const session = sessionData.session;
      if (!session?.user) {
        onToast("Sign in required", "Sign in to submit a campus support ticket.");
        return;
      }
      const { data: ticket, error } = await publicSupabase
        .from("buildx_support_tickets")
        .insert({
          ticket_number: `BX-${new Date().getUTCFullYear()}-${crypto.randomUUID().toUpperCase()}`,
          submitted_by: session.user.id,
          subject: "Public website support request",
          description: message.trim(),
          category: "general",
        })
        .select("ticket_number")
        .single();
      if (error) {
        onToast("Ticket not created", error.message);
        return;
      }
      setSubmittedTicket(ticket.ticket_number);
      onToast("Support ticket created", `Reference: ${ticket.ticket_number}`);
      setMessage("");
    })();
  };

  return (
    <div className="min-h-screen bg-[#F3F7FC] pb-16">
      {/* Hero */}
      <section className="bg-gradient-to-r from-[#0B162C] via-[#003194] to-[#0055F5] px-4 py-12 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1280px] space-y-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-blue-100">
              <Headphones className="h-3.5 w-3.5" />
              Campus Support &amp; Project Guidance Desk
            </span>
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
              Get in Touch with Build-X Administrators
            </h1>
            <p className="text-sm leading-relaxed text-blue-100/90 sm:text-base">
              Questions about Admin Verification, lab equipment access, hackathon submissions, or
              project guidance requests? Reach our campus team directly.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            {[
              { label: "Avg. Response Time", val: "< 24 Hours" },
              { label: "Admin Reviewers", val: "12 Active" },
              { label: "Innovation Center", val: "Room 3112" },
              { label: "Support Coverage", val: "Mon – Sat" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/20 bg-white/12 p-4 backdrop-blur-md"
              >
                <p className="text-xs text-blue-100">{stat.label}</p>
                <p className="font-display mt-0.5 text-xl font-extrabold tabular-nums">
                  {stat.val}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1280px] space-y-10 px-4 pt-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Left Support Info & FAQs */}
          <div className="space-y-6 lg:col-span-5">
            <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EBF3FF] text-[#0055F5]">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#0B1026]">
                    Sri Venkateswara College of Engineering, Tirupati
                  </h2>
                  <p className="text-xs text-slate-500">Research &amp; Student Prototyping Wing</p>
                </div>
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-2 text-xs text-slate-600">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0055F5]" />
                  <span>
                    3rd Block, 1st Floor, Room No - 3112, Sri Venkateswara College of Engineering,
                    Tirupati
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#0055F5]" />
                  <span>buildx-support@svce.edu.in</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#0055F5]" />
                  <span>+91 9391353310</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#0055F5]" />
                  <span>Project Guidance Hours: Mon – Sat, 9:30 AM – 4:30 PM</span>
                </div>
              </div>
            </div>

            {/* FAQs */}
            <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#0B1026]">
                Frequently Asked Questions
              </h2>
              <div className="space-y-2.5">
                {faqUnavailable ? (
                  <p className="text-sm text-slate-600">
                    FAQs are not available because this production database has no FAQ table.
                  </p>
                ) : null}
                {!faqUnavailable && faqs.length === 0 ? (
                  <p className="text-sm text-slate-600">No FAQs are currently available.</p>
                ) : null}
                {faqs.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={faq.question}
                      className="overflow-hidden rounded-2xl border border-slate-200/80"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 bg-[#F8FBFF] px-4 py-3 text-left hover:bg-[#F0F6FF]"
                      >
                        <span className="text-xs font-bold text-[#0B1026]">{faq.question}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="border-t border-slate-100 bg-white px-4 py-3 text-xs leading-relaxed text-slate-600">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Message Form & Map */}
          <div className="space-y-6 lg:col-span-7">
            <div className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#0B1026]">
                    Send us a Message
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Creates a tracked campus support ticket with instant confirmation.
                  </p>
                </div>
                <MessageSquare className="h-6 w-6 text-[#0055F5]" />
              </div>

              {submittedTicket && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-xs font-bold text-emerald-900">
                        Ticket {submittedTicket} Received!
                      </p>
                      <p className="text-xs text-emerald-700">
                        Your request was saved as a support ticket.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Message
                  </label>
                  <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your support request..."
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-[#0055F5] focus:ring-2 focus:ring-[#0055F5]/20 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0055F5] px-6 py-3 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-[#0043B3]"
                >
                  <Send className="h-4 w-4" />
                  <span>Submit Support Message</span>
                </button>
              </form>
            </div>

            {/* Campus Map Banner */}
            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="relative h-52 overflow-hidden rounded-2xl bg-[#EBF3FF]">
                <SafeImage
                  src={DESIGN_IMAGES.contactMapBackdrop}
                  alt="Campus Innovation Hub Map"
                  className="h-full w-full object-cover"
                />
                <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/95 p-3.5 backdrop-blur-md">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-[#0055F5]" />
                    <div>
                      <p className="text-xs font-bold text-[#0B1026]">
                        Sri Venkateswara College of Engineering, Tirupati · 3rd Block, 1st Floor,
                        Room No - 3112
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Project guidance desk open Mon – Sat, 9:30 AM – 4:30 PM
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
