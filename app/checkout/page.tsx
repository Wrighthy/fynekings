"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Nav from "@/components/sections/Nav";
import Footer from "@/components/sections/Footer";
import { useCart, fmt } from "@/lib/store";
import { useAuth } from "@/lib/authStore";
import { FYNEKINGS_BANK_DETAILS } from "@/lib/bankConfig";

function CheckoutContent() {
  const router = useRouter();
  const cart = useCart((s) => s.cart);
  const user = useAuth((s) => s.user);

  const [form, setForm] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    shippingAddress: "",
    city: "Lagos",
    country: "Nigeria",
  });

  const [paymentMethod, setPaymentMethod] = useState<"paystack" | "bank_transfer">("paystack");

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        customerName: user.name || prev.customerName,
        customerEmail: user.email || prev.customerEmail,
        customerPhone: user.phone || prev.customerPhone,
        shippingAddress: user.shippingAddress || prev.shippingAddress,
        city: user.city || prev.city,
        country: user.country || prev.country,
      }));
    }
  }, [user]);

  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountAmount: number } | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoMsg, setPromoMsg] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const subtotal = cart.reduce((a, b) => a + b.amount, 0);
  const totalFees = paymentMethod === "paystack" ? cart.reduce((a, b) => a + b.fee, 0) : 0;
  const discountAmount = appliedPromo ? appliedPromo.discountAmount : 0;
  const grandTotal = Math.max(0, subtotal + totalFees - discountAmount);

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    setPromoLoading(true);
    setPromoMsg("");

    try {
      const res = await fetch("/api/promo/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoInput, subtotal }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAppliedPromo({ code: data.code, discountAmount: data.discountAmount });
        setPromoMsg(`✓ Code ${data.code} applied! Saved ${fmt(data.discountAmount)}`);
      } else {
        setPromoMsg(`✕ ${data.error || "Failed to apply promo code."}`);
      }
    } catch {
      setPromoMsg("✕ Network error applying promo.");
    } finally {
      setPromoLoading(false);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) return;
    setLoading(true);
    setError("");

    try {
      // Step 1: Create Order & Initialize Payment on Backend
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart,
          ...form,
          promoCode: appliedPromo?.code || null,
          paymentMethod,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.orderId) {
        setError(data.error || "Failed to initialize order.");
        setLoading(false);
        return;
      }

      // Step 2: Payment flow handling
      if (paymentMethod === "paystack") {
        if (data.authorizationUrl) {
          // Send customer to Paystack hosted payment page
          window.location.href = data.authorizationUrl;
          return;
        } else {
          setError(data.error || "Paystack authorization URL could not be generated.");
          setLoading(false);
        }
      } else {
        // Bank Transfer flow: Clear cart and route to order confirmation with bank details
        useCart.setState({ cart: [] });
        router.push(`/checkout/success?orderId=${data.orderId}&method=transfer`);
      }
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  if (!cart.length) {
    return (
      <div style={{ background: "var(--black)", minHeight: "100vh", fontFamily: "Raleway, sans-serif" }}>
        <Nav />
        <div style={{ padding: "180px 24px 100px", maxWidth: "600px", margin: "0 auto", textAlign: "center" }}>
          <div style={{ fontSize: "14px", letterSpacing: ".12em", color: "var(--gold)", textTransform: "uppercase", marginBottom: "16px" }}>
            Luxury Checkout Portal
          </div>
          <h1 style={{ fontFamily: "Playfair Display, serif", fontSize: "2.8rem", color: "var(--white)", fontWeight: 300, marginBottom: "20px" }}>
            Your Cart is Empty
          </h1>
          <p style={{ fontSize: "15px", lineHeight: 2, color: "var(--muted)", marginBottom: "32px" }}>
            Select your timepiece from our collection to proceed to checkout.
          </p>
          <Link href="/collection" className="btn-primary" style={{ display: "inline-flex" }}>
            <span>Explore Collection</span>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div style={{ background: "var(--black)", minHeight: "100vh", fontFamily: "Raleway, sans-serif" }}>
      <Nav />

      {/* Header */}
      <div style={{ padding: "160px 24px 40px", maxWidth: "1200px", margin: "0 auto" }}>
        <div style={{ fontSize: "14px", letterSpacing: ".12em", color: "var(--gold)", textTransform: "uppercase", marginBottom: "8px" }}>
          Encrypted Security
        </div>
        <h1 style={{ fontFamily: "Playfair Display, serif", fontSize: "clamp(2.4rem, 5vw, 3.8rem)", color: "var(--white)", fontWeight: 300 }}>
          Acquisition <em style={{ fontStyle: "italic", color: "var(--gold)" }}>Checkout</em>
        </h1>
      </div>

      {/* Grid */}
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "0 24px 100px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 460px), 1fr))", gap: "60px", alignItems: "start" }}>
        {/* Form */}
        <div style={{ background: "var(--dark2)", border: "1px solid var(--dark3)", padding: "40px" }}>
          <h2 style={{ fontFamily: "Playfair Display, serif", fontSize: "1.6rem", color: "var(--white)", fontWeight: 300, marginBottom: "12px" }}>
            1. Shipping & Contact Details
          </h2>

          {/* Guest notice with optional sign-in prompt */}
          {!user && (
            <div style={{ padding: "12px 16px", background: "rgba(196,169,98,0.06)", border: "1px solid rgba(196,169,98,0.2)", marginBottom: "20px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <span style={{ fontSize: "14px", color: "var(--muted)", letterSpacing: ".05em" }}>Checking out as guest.</span>
              <Link href={`/login?redirect=${encodeURIComponent("/checkout")}`} style={{ fontSize: "14px", color: "var(--gold)", textDecoration: "none", letterSpacing: ".1em", textTransform: "uppercase" }}>
                Sign In →
              </Link>
            </div>
          )}

          {error && (
            <div style={{ padding: "14px", background: "rgba(139, 32, 32, 0.2)", border: "1px solid var(--crimson)", color: "#ff6b6b", fontSize: "14px", marginBottom: "24px" }}>
              {error}
            </div>
          )}

          <form onSubmit={handleCheckout} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div>
              <label style={{ display: "block", fontSize: "14px", letterSpacing: ".2em", color: "var(--muted)", textTransform: "uppercase", marginBottom: "6px" }}>Full Name *</label>
              <input
                type="text"
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="Prince Olayemi"
                style={{ width: "100%", padding: "14px", background: "var(--dark)", border: "1px solid var(--dark4)", color: "var(--white)", fontSize: "15px", outline: "none" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "14px", letterSpacing: ".2em", color: "var(--muted)", textTransform: "uppercase", marginBottom: "6px" }}>Email Address *</label>
                <input
                  type="email"
                  required
                  value={form.customerEmail}
                  onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  placeholder="olayemi@example.com"
                  style={{ width: "100%", padding: "14px", background: "var(--dark)", border: "1px solid var(--dark4)", color: "var(--white)", fontSize: "15px", outline: "none" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "14px", letterSpacing: ".2em", color: "var(--muted)", textTransform: "uppercase", marginBottom: "6px" }}>Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  placeholder="+234 803 000 0000"
                  style={{ width: "100%", padding: "14px", background: "var(--dark)", border: "1px solid var(--dark4)", color: "var(--white)", fontSize: "15px", outline: "none" }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "14px", letterSpacing: ".2em", color: "var(--muted)", textTransform: "uppercase", marginBottom: "6px" }}>Delivery Address *</label>
              <input
                type="text"
                required
                value={form.shippingAddress}
                onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                placeholder="Ahmadu Bello Way, Victoria Island"
                style={{ width: "100%", padding: "14px", background: "var(--dark)", border: "1px solid var(--dark4)", color: "var(--white)", fontSize: "15px", outline: "none" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "14px", letterSpacing: ".2em", color: "var(--muted)", textTransform: "uppercase", marginBottom: "6px" }}>City *</label>
                <input
                  type="text"
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Lagos"
                  style={{ width: "100%", padding: "14px", background: "var(--dark)", border: "1px solid var(--dark4)", color: "var(--white)", fontSize: "15px", outline: "none" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "14px", letterSpacing: ".2em", color: "var(--muted)", textTransform: "uppercase", marginBottom: "6px" }}>Country</label>
                <input
                  type="text"
                  readOnly
                  value="Nigeria"
                  style={{ width: "100%", padding: "14px", background: "var(--dark3)", border: "1px solid var(--dark4)", color: "var(--gold)", fontSize: "15px", outline: "none" }}
                />
              </div>
            </div>

            {/* Section 2: Payment Method Selection */}
            <div style={{ marginTop: "20px", borderTop: "1px solid var(--dark3)", paddingTop: "24px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "16px" }}>
                <h2 style={{ fontFamily: "Playfair Display, serif", fontSize: "1.6rem", color: "var(--white)", fontWeight: 300, margin: 0 }}>
                  2. Select Payment Method
                </h2>
                <span style={{ fontSize: "14px", letterSpacing: ".15em", color: "var(--gold)", textTransform: "uppercase" }}>
                  Secured &amp; Verified
                </span>
              </div>

              {/* Payment Method Selector Cards */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "20px" }}>
                {/* Option 1: Paystack */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod("paystack")}
                  style={{
                    padding: "16px",
                    background: paymentMethod === "paystack" ? "rgba(196, 169, 98, 0.08)" : "var(--dark)",
                    border: `1px solid ${paymentMethod === "paystack" ? "var(--gold)" : "var(--dark4)"}`,
                    textAlign: "left",
                    cursor: "pointer",
                    transition: "all .2s ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ fontSize: "15px", fontWeight: 600, color: paymentMethod === "paystack" ? "var(--gold)" : "var(--white)", letterSpacing: ".05em" }}>
                      Paystack
                    </span>
                    <span style={{ width: "12px", height: "12px", borderRadius: "50%", border: `1px solid ${paymentMethod === "paystack" ? "var(--gold)" : "var(--muted)"}`, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                      {paymentMethod === "paystack" && <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--gold)" }}></span>}
                    </span>
                  </div>
                  <div style={{ fontSize: "14px", color: "var(--muted)", lineHeight: 1.5 }}>
                    Instant debit/credit cards (Mastercard, Visa, Verve) &amp; Apple Pay
                  </div>
                </button>

                {/* Option 2: Bank Transfer */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod("bank_transfer")}
                  style={{
                    padding: "16px",
                    background: paymentMethod === "bank_transfer" ? "rgba(196, 169, 98, 0.08)" : "var(--dark)",
                    border: `1px solid ${paymentMethod === "bank_transfer" ? "var(--gold)" : "var(--dark4)"}`,
                    textAlign: "left",
                    cursor: "pointer",
                    transition: "all .2s ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ fontSize: "15px", fontWeight: 600, color: paymentMethod === "bank_transfer" ? "var(--gold)" : "var(--white)", letterSpacing: ".05em" }}>
                      Bank Transfer
                    </span>
                    <span style={{ width: "12px", height: "12px", borderRadius: "50%", border: `1px solid ${paymentMethod === "bank_transfer" ? "var(--gold)" : "var(--muted)"}`, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                      {paymentMethod === "bank_transfer" && <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--gold)" }}></span>}
                    </span>
                  </div>
                  <div style={{ fontSize: "14px", color: "var(--muted)", lineHeight: 1.5 }}>
                    Direct corporate bank transfer with instant concierge invoice confirmation
                  </div>
                </button>
              </div>

              {/* Dynamic Note based on selected method */}
              {paymentMethod === "paystack" ? (
                <p style={{ fontSize: "14px", color: "var(--muted)", lineHeight: 1.8, marginBottom: "20px" }}>
                  Payment processed via 256-bit encrypted Paystack payment gateway with instant backend verification.
                </p>
              ) : (
                <div style={{ background: "var(--dark)", border: "1px solid var(--dark4)", padding: "16px", marginBottom: "20px", fontSize: "14px", lineHeight: 1.8 }}>
                  <div style={{ color: "var(--gold)", fontWeight: 600, textTransform: "uppercase", letterSpacing: ".15em", fontSize: "14px", marginBottom: "6px" }}>
                    Corporate Account Wire
                  </div>
                  <div style={{ color: "var(--white)" }}>Bank: {FYNEKINGS_BANK_DETAILS.bankName}</div>
                  <div style={{ color: "var(--white)" }}>Account: {FYNEKINGS_BANK_DETAILS.accountName}</div>
                  <div style={{ color: "var(--gold)", fontFamily: "monospace", letterSpacing: ".1em", fontSize: "15px", margin: "4px 0" }}>
                    {FYNEKINGS_BANK_DETAILS.accountNumber}
                  </div>
                  <div style={{ color: "var(--muted)", fontSize: "14px" }}>
                    Place order to lock allocation. Your unique order reference will be generated for payment narration.
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                style={{
                  width: "100%",
                  padding: "20px",
                  background: "var(--gold)",
                  color: "var(--black)",
                  border: "none",
                  fontSize: "14px",
                  letterSpacing: ".12em",
                  textTransform: "uppercase",
                  fontWeight: 600,
                  cursor: loading ? "wait" : "pointer",
                }}
              >
                {loading
                  ? "Processing Acquisition..."
                  : paymentMethod === "paystack"
                  ? `Pay via Paystack (${fmt(grandTotal)}) →`
                  : `Confirm Order with Bank Transfer (${fmt(grandTotal)}) →`}
              </button>
            </div>
          </form>
        </div>

        {/* Order Summary Sidebar */}
        <div style={{ background: "var(--dark2)", border: "1px solid var(--dark3)", padding: "36px" }}>
          <div style={{ fontSize: "14px", letterSpacing: ".12em", color: "var(--gold)", textTransform: "uppercase", marginBottom: "20px" }}>
            Acquisition Summary ({cart.length})
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginBottom: "24px" }}>
            {cart.map((item, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--dark3)", paddingBottom: "12px" }}>
                <div>
                  <div style={{ fontFamily: "Playfair Display, serif", fontSize: "1.1rem", color: "var(--white)" }}>{item.name}</div>
                  <div style={{ fontSize: "14px", color: "var(--muted)", textTransform: "uppercase" }}>{item.series}</div>
                </div>
                <div style={{ fontFamily: "Playfair Display, serif", fontSize: "1.1rem", color: "var(--gold)" }}>
                  {fmt(item.amount)}
                </div>
              </div>
            ))}
          </div>

          {/* Promo Code Input */}
          <div style={{ borderTop: "1px solid var(--dark3)", paddingTop: "20px", marginBottom: "20px" }}>
            <label style={{ display: "block", fontSize: "14px", letterSpacing: ".12em", color: "var(--gold-dk)", textTransform: "uppercase", marginBottom: "8px" }}>
              Promo / VIP Voucher Code
            </label>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="ROYAL15"
                style={{ flex: 1, padding: "10px 14px", background: "var(--dark)", border: "1px solid var(--dark4)", color: "var(--gold)", fontSize: "15px", outline: "none" }}
              />
              <button
                type="button"
                onClick={handleApplyPromo}
                disabled={promoLoading}
                style={{ padding: "10px 16px", background: "var(--gold-dk)", color: "var(--white)", border: "none", fontSize: "14px", letterSpacing: ".2em", textTransform: "uppercase", cursor: "pointer" }}
              >
                {promoLoading ? "..." : "Apply"}
              </button>
            </div>
            {promoMsg && (
              <div style={{ fontSize: "14px", marginTop: "8px", color: promoMsg.startsWith("✓") ? "var(--gold)" : "#ff6b6b" }}>
                {promoMsg}
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "14px", color: "var(--text)", borderTop: "1px solid var(--dark3)", paddingTop: "16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Subtotal</span>
              <span style={{ color: "var(--white)" }}>{fmt(subtotal)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Processing &amp; Gateway Fees</span>
              <span style={{ color: "var(--white)" }}>
                {totalFees > 0 ? fmt(totalFees) : "COMPLIMENTARY"}
              </span>
            </div>
            {discountAmount > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--gold)" }}>
                <span>Promo Discount ({appliedPromo?.code})</span>
                <span>-{fmt(discountAmount)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
              <span>Insured Express Shipping</span>
              <span style={{ color: "var(--gold)", textAlign: "right" }}>Arranged via Courier</span>
            </div>
            <div style={{ fontSize: "13px", color: "var(--muted)", lineHeight: 1.5 }}>
              A courier will contact you after checkout to discuss delivery and confirm shipping fees.
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "1.2rem", fontFamily: "Playfair Display, serif", color: "var(--gold)", borderTop: "1px solid var(--dark4)", paddingTop: "16px", marginTop: "6px" }}>
              <span>Total Payable</span>
              <span>{fmt(grandTotal)}</span>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}

// Checkout is intentionally open to guests — no ProtectedRoute wrapper.
// Registered users are detected server-side via cookie in /api/checkout.
export default function CheckoutPage() {
  return <CheckoutContent />;
}
