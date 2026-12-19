import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { LogIn, ShieldCheck, Volume2, Layers } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { unlockAudioContext } from '../lib/audioAlerts';
import { AppBrandLogo, GoldMBackgroundWatermark } from './GoldMLogo';

export function AuthGate() {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async () => {
    unlockAudioContext();
    setSigningIn(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تسجيل الدخول.';
      setErrorMsg(`تعذر إتمام تسجيل الدخول بحساب Google: ${msg}`);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div
      className="app-gold-theme relative min-h-screen light-red-canvas flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden"
      dir="rtl"
    >
      <GoldMBackgroundWatermark />

      {/* Top-right floating program brand emblem */}
      <div className="fixed top-5 right-5 z-20 flex items-center gap-3 gold-card rounded-xl px-3.5 py-2">
        <AppBrandLogo size="sm" />
        <span className="text-sm font-bold text-[#3a1216] whitespace-nowrap">
          برنامج المبيعات ومراقبة المخزون
        </span>
      </div>

      <div className="relative z-10 max-w-3xl w-full mx-auto gold-card rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5 mb-6">
              <AppBrandLogo size="lg" />
              <div>
                <span className="block text-xl font-bold text-[#3a1216] tracking-tight">
                  برنامج المبيعات ومراقبة المخزون
                </span>
                <span className="block text-xs font-semibold text-[#6b161c] mt-0.5">
                  إدارة المخازن · نقاط البيع · التنبيه الصوتي
                </span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#3a1216] leading-snug mb-3 text-balance">
              اربط مبيعاتك بأرصدة المخازن والأسعار المتعددة في لوحة واحدة
            </h1>
            <p className="text-sm text-[#5b2427] leading-relaxed mb-8">
              أدر الفروع والمخازن والموظفين، ابحث لحظياً عن رصيد أي منتج داخل كل مخزن، وأصدر فواتير البيع بخصم تلقائي من مخزن واحد أو أكثر مع تنبيه صوتي فوري عند انخفاض المخزون.
            </p>
          </div>

          <div>
            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-[#fee2e2] border border-[#b91c1c] text-xs font-semibold text-[#7f1d1d]">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-3.5 btn-royal disabled:opacity-60 text-sm font-bold rounded-xl transition-all cursor-pointer"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>{signingIn ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول باستخدام حساب Google'}</span>
            </button>

            <p className="mt-4 text-xs font-semibold text-[#6b3030]">
              تُحفظ بيانات فروعك ومخازنك ومبيعاتك بشكل آمن ومعزول لكل حساب.
            </p>
          </div>
        </div>

        <div className="md:col-span-5 bg-gradient-to-b from-[#69151b] to-[#470d11] text-[#fceeb5] p-8 flex flex-col justify-center gap-6 border-t md:border-t-0 md:border-r border-[#c49622]/70">
          <div className="flex items-start gap-3">
            <Layers className="w-5 h-5 text-[#f4cf64] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[#fde68a] mb-1">ربط شامل للفروع والمخازن</h2>
              <p className="text-xs text-[#f6dfb0] leading-relaxed">
                إضافة فروع ومخازن وموظفين وتسعير متعدد (قطاعي، جملة، خاص) مع فاتورة بيع تدعم أكثر من مخزن لنفس العميل.
              </p>
            </div>
          </div>

          <div className="h-px bg-[#c49622]/35" />

          <div className="flex items-start gap-3">
            <Volume2 className="w-5 h-5 text-[#f4cf64] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[#fde68a] mb-1">تنبيه صوتي لانخفاض المخزون</h2>
              <p className="text-xs text-[#f6dfb0] leading-relaxed">
                إشعار صوتي ونطق عربي فوري عند وصول أي منتج للحد الأدنى داخل أي مخزن أثناء البيع أو تعديل الرصيد.
              </p>
            </div>
          </div>

          <div className="h-px bg-[#c49622]/35" />

          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#f4cf64] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[#fde68a] mb-1">خصم فوري ومنع العجز</h2>
              <p className="text-xs text-[#f6dfb0] leading-relaxed">
                التحقق التلقائي من رصيد كل مخزن قبل إتمام أي فاتورة بيع مع إمكانية الإلغاء والاسترجاع.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
