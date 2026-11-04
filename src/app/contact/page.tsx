"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, MessageSquare, Send, CheckCircle2, ArrowLeft, Sparkles, User, MapPin } from "lucide-react";

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "Editorial Inquiry",
    message: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) return;
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-transparent text-[#EDEAE3] pt-28 pb-20 px-4 sm:px-6 lg:px-8 relative z-1">
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Back Link */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#77777F] hover:text-[#C5A46D] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Cinema Sanctuary</span>
        </Link>

        {/* Header */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#17171B] border border-[#C5A46D]/30 text-xs font-mono text-[#C5A46D]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>DISPATCH & CURATION DESK</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#EDEAE3]">
            Curator Inquiries
          </h1>
          <p className="text-sm text-[#77777F] max-w-xl">
            Have thoughts on cinema, feature feedback, partnership proposals, or festival discoveries? Reach directly into the CINNOIR editorial team.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Contact Details & Creator Info */}
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
              <h3 className="font-cinzel text-sm font-bold text-[#EDEAE3] uppercase tracking-wider">
                Direct Dispatch
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-3 text-[#77777F]">
                  <Mail className="w-4 h-4 text-[#C5A46D]" />
                  <span className="font-mono text-[#EDEAE3]">curator@cinnoir.film</span>
                </div>
                <div className="flex items-center gap-3 text-[#77777F]">
                  <MapPin className="w-4 h-4 text-[#C5A46D]" />
                  <span>Mumbai & Bengaluru, India</span>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-3">
              <h3 className="font-cinzel text-sm font-bold text-[#EDEAE3] uppercase tracking-wider flex items-center gap-2">
                <User className="w-4 h-4 text-[#C5A46D]" />
                Creator & Architect
              </h3>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#EDEAE3]">Sahil Rathod</p>
                <p className="text-xs text-[#C5A46D] font-mono">Lead Product Architect & Designer</p>
              </div>
              <p className="text-xs text-[#77777F] leading-relaxed">
                Dedicated to designing evocative digital experiences that honor cinematic storytelling and technical rigor.
              </p>
            </div>
          </div>

          {/* Form */}
          <div className="lg:col-span-2">
            <div className="p-8 rounded-3xl bg-[#17171B] border border-white/8 relative overflow-hidden">
              {submitted ? (
                <div className="py-12 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/40 text-[#C5A46D] flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="font-cinzel text-2xl font-bold text-[#EDEAE3]">
                    Dispatch Received
                  </h3>
                  <p className="text-xs text-[#77777F] max-w-md mx-auto leading-relaxed">
                    Thank you, <strong className="text-[#EDEAE3]">{formData.name}</strong>. Your message has been logged in our dispatch queue. Our editorial desk will respond within 48 hours.
                  </p>
                  <button
                    onClick={() => {
                      setSubmitted(false);
                      setFormData({ name: "", email: "", subject: "Editorial Inquiry", message: "" });
                    }}
                    className="mt-4 px-5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-[#C5A46D] hover:bg-white/10 transition-colors"
                  >
                    Send Another Dispatch
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
                        Your Name
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Satyajit Ray"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F]/50 focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="cinephile@domain.com"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F]/50 focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
                      Inquiry Category
                    </label>
                    <select
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
                    >
                      <option value="Editorial Inquiry">Editorial & Film Curation</option>
                      <option value="Feature Request">Platform Feature Request</option>
                      <option value="Bug Report">Data Accuracy or Bug Report</option>
                      <option value="Partnership">Festival / Distribution Partnership</option>
                      <option value="Other">Other Inquiry</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
                      Message
                    </label>
                    <textarea
                      required
                      rows={5}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Share your thoughts, recommendations, or questions..."
                      className="w-full px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F]/50 focus:outline-none focus:border-[#C5A46D] resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase flex items-center justify-center gap-2 hover:bg-[#d8b57e] transition-all shadow-[0_4px_20px_rgba(197,164,109,0.25)]"
                  >
                    <Send className="w-4 h-4" />
                    <span>Transmit Dispatch</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
