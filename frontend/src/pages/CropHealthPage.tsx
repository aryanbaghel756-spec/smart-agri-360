import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Camera as CapCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  Droplets,
  Leaf,
  Loader2,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Sun,
} from 'lucide-react';
import { useAgri } from '../context/AgriContext';
import { apiRequest } from '../services/api';

interface PlantScanResult {
  is_plant: boolean;
  plant_name: string;
  scientific_name: string;
  category: string;
  growing_season: string;
  ideal_climate: string;
  soil_and_water_guide: string;
  health_status: string;
  infection_name: string;
  confidence_note: string;
  symptoms_observed: string[];
  organic_solutions: string[];
  chemical_or_expert_treatment: string[];
  preventive_tips: string[];
  reference_sources: string[];
  zone_a_updated?: boolean;
  zone_a_name_en?: string | null;
  zone_a_name_hi?: string | null;
}

function splitPlantNames(rawName: string): { en: string; hi: string } {
  const cleaned = rawName.trim();
  const match = cleaned.match(/^([^()]+?)\s*\(([^()]+?)\)\s*$/);
  if (match) {
    const en = match[1].trim().slice(0, 80);
    const hi = match[2].trim().slice(0, 80);
    return { en: en || cleaned.slice(0, 80), hi: hi || en };
  }
  return { en: cleaned.slice(0, 80), hi: cleaned.slice(0, 80) };
}

const SYMPTOMS = [
  { id: 'yellow_lower_leaves', en: 'Yellowing older/lower leaves', hi: 'पुरानी पत्तियां पीली पड़ना' },
  { id: 'purple_tint', en: 'Purplish tint on leaves/stems', hi: 'पत्तियों पर बैंगनी रंग' },
  { id: 'brown_spots', en: 'Dark brown/black spots or rings', hi: 'भूरे या काले धब्बे' },
  { id: 'white_powder', en: 'White powdery coating', hi: 'सफेद पाउडर जैसी परत' },
  { id: 'curling_wilting', en: 'Leaf curling or daytime wilting', hi: 'पत्तियां मुड़ना या मुरझाना' },
];

export const CropHealthPage: React.FC = () => {
  const { lang, soilTests, telemetry, user, updateZoneCrop } = useAgri();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<PlantScanResult | null>(null);
  const [scanError, setScanError] = useState('');
  const [scanning, setScanning] = useState(false);

  // Offline / Manual Symptom Fallback State
  const [selectedSymptom, setSelectedSymptom] = useState('yellow_lower_leaves');
  const [symptomResult, setSymptomResult] = useState<{
    possibleIssue: string;
    confidenceNote: string;
    actionSteps: string[];
  } | null>(null);

  const latestSoil = soilTests[0];

  // Prevent ObjectURL memory leak when replacing or unmounting preview
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const compressImageIfNeeded = async (file: File): Promise<File> => {
    if (file.size <= 1_200_000) return file;
    return new Promise((resolve) => {
      const img = new Image();
      const tmpUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(tmpUrl);
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (blob && blob.size < file.size) {
              resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
            } else {
              resolve(file);
            }
          },
          'image/jpeg',
          0.85
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(tmpUrl);
        resolve(file);
      };
      img.src = tmpUrl;
    });
  };

  const handleBrowserFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const optimized = await compressImageIfNeeded(file);
    setSelectedFile(optimized);
    setPreviewUrl(URL.createObjectURL(optimized));
    setScanError('');
  };

  const handleNativeCameraScan = async () => {
    setScanError('');
    try {
      const photo = await CapCamera.getPhoto({
        quality: 85,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source: CameraSource.Prompt,
      });
      if (!photo.base64String) return;
      const mime = `image/${photo.format || 'jpeg'}`;
      const byteStr = atob(photo.base64String);
      const bytes = new Uint8Array(byteStr.length);
      for (let i = 0; i < byteStr.length; i++) {
        bytes[i] = byteStr.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mime });
      const file = new File([blob], `plant_scan.${photo.format || 'jpg'}`, { type: mime });
      setSelectedFile(file);
      setPreviewUrl(`data:${mime};base64,${photo.base64String}`);
    } catch (err) {
      if (err instanceof Error && !err.message.toLowerCase().includes('cancel')) {
        setScanError(err.message);
      }
    }
  };

  const handleAiCameraScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setScanError('');
    if (!selectedFile) {
      setScanError(
        lang === 'hi'
          ? 'कृपया पहले पौधे या पत्ती की फोटो खींचें या चुनें'
          : 'Please take or choose a photo of the plant/leaf first'
      );
      return;
    }
    if (!user) return;

    setScanning(true);
    try {
      const formData = new FormData();
      formData.append('image', selectedFile);
      const res = await apiRequest<PlantScanResult>(`/farms/${user.farmId}/plant-scan`, {
        method: 'POST',
        body: formData,
      });
      setScanResult(res);
      const rawName = (res.plant_name || '').trim();
      if (
        res.is_plant &&
        rawName &&
        !['unidentified plant', 'unknown'].includes(rawName.toLowerCase())
      ) {
        const parsed =
          res.zone_a_name_en && res.zone_a_name_hi
            ? { en: res.zone_a_name_en, hi: res.zone_a_name_hi }
            : splitPlantNames(rawName);
        await updateZoneCrop('A', {
          cropNameEn: parsed.en,
          cropNameHi: parsed.hi,
        });
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Plant scan failed');
    } finally {
      setScanning(false);
    }
  };

  const handleSymptomAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user) {
      try {
        const res = await apiRequest<{
          possible_issue: string;
          confidence_note: string;
          action_steps: string[];
        }>(`/farms/${user.farmId}/crop-health`, {
          method: 'POST',
          body: JSON.stringify({
            symptom_code: selectedSymptom,
            image_name: selectedFile?.name || 'smartphone_upload.jpg',
          }),
        });
        setSymptomResult({
          possibleIssue: res.possible_issue,
          confidenceNote: res.confidence_note,
          actionSteps: res.action_steps,
        });
        return;
      } catch {
        // Fallback to local rule advisory
      }
    }

    const phNote = latestSoil?.ph ? `Soil pH ${latestSoil.ph}` : 'Soil pH not tested';
    let issue = 'Possible Nutrient Imbalance or Early Stress';
    const steps = ['Verify with local Krishi Vigyan Kendra (KVK) before spraying chemicals.'];

    if (selectedSymptom === 'yellow_lower_leaves') {
      issue = 'Possible Nitrogen Deficiency or Over-Watering Root Stress';
      steps.unshift(
        `Current Soil A moisture: ${telemetry.soilZoneA}%. Avoid waterlogging; check Soil Health Card N status.`
      );
    } else if (selectedSymptom === 'brown_spots' || selectedSymptom === 'white_powder') {
      issue = 'Possible Fungal Leaf Spot / Mildew Indicator';
      steps.unshift(
        `Air humidity is ${telemetry.humidity}%. Improve airflow and avoid late-evening overhead watering.`
      );
    } else if (selectedSymptom === 'purple_tint') {
      issue = 'Possible Phosphorus Uptake Lockout (Check Soil pH)';
      steps.unshift(`${phNote}. Extreme pH (<5.5 or >7.8) reduces phosphorus availability.`);
    } else {
      issue = 'Possible Moisture Stress or Sap-Sucking Pest Activity';
      steps.unshift('Inspect underside of leaves and verify soil probe depth.');
    }

    setSymptomResult({
      possibleIssue: issue,
      confidenceNote: `Combined visual symptom + ${phNote}. Advisory only.`,
      actionSteps: steps,
    });
  };

  const isHealthy = scanResult?.health_status.toLowerCase().includes('healthy');

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {lang === 'hi' ? 'AI कैमरा प्लांट और रोग डॉक्टर' : 'AI Camera Plant & Crop Doctor'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {lang === 'hi'
            ? 'किसी भी पौधे या फसल की फोटो लें — नाम, सही मौसम, रोग/इन्फेक्शन और इलाज तुरंत जानें।'
            : 'Take a photo of any plant or crop to identify its name, growing season, infection, and verified treatments.'}
        </p>
      </div>

      {/* Primary Camera Vision Scanner */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleAiCameraScan} className="agri-card space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Camera className="h-4 w-4 text-emerald-700" />
              {lang === 'hi' ? '1. कैमरा से फोटो लें' : '1. Capture or Upload Plant Photo'}
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              Vision AI
            </span>
          </div>

          {Capacitor.isNativePlatform() ? (
            <button
              type="button"
              onClick={() => void handleNativeCameraScan()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 py-5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
            >
              <Camera className="h-5 w-5" />
              {lang === 'hi' ? 'कैमरा खोलें / गैलरी चुनें' : 'Open Phone Camera or Gallery'}
            </button>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-5 text-center transition hover:border-emerald-400 hover:bg-emerald-50/30">
              <Camera className="h-6 w-6 text-emerald-700" />
              <span className="text-xs font-semibold text-slate-700">
                {lang === 'hi' ? 'फोटो खींचने या चुनने के लिए क्लिक करें' : 'Click to take photo or upload leaf image'}
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleBrowserFilePick}
                className="hidden"
              />
            </label>
          )}

          {previewUrl && (
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <img
                src={previewUrl}
                alt="Plant preview"
                className="h-52 w-full object-cover"
              />
            </div>
          )}

          {scanError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
              {scanError}
            </div>
          )}

          <button type="submit" disabled={scanning || !selectedFile} className="agri-btn-primary w-full">
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {scanning
              ? lang === 'hi'
                ? 'पौधे की पहचान और जांच हो रही है...'
                : 'Scanning Plant & Diagnosis...'
              : lang === 'hi'
                ? 'पौधा पहचानें और इलाज देखें'
                : 'Identify Plant, Season & Cure'}
          </button>
        </form>

        {/* AI Result Card */}
        <div className="agri-card lg:col-span-7">
          {scanResult ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    {scanResult.category}
                  </span>
                  <h2 className="mt-1.5 text-xl font-bold text-slate-900">{scanResult.plant_name}</h2>
                  <p className="text-xs italic text-slate-500">{scanResult.scientific_name}</p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                    isHealthy ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {isHealthy ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                  {scanResult.health_status}
                </span>
              </div>

              {scanResult.is_plant &&
                scanResult.plant_name &&
                !['unidentified plant', 'unknown'].includes(scanResult.plant_name.toLowerCase()) && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      {lang === 'hi'
                        ? `ज़ोन A अपडेट हो गया → ${scanResult.zone_a_name_hi || splitPlantNames(scanResult.plant_name).hi}`
                        : `Zone A updated → ${scanResult.zone_a_name_en || splitPlantNames(scanResult.plant_name).en}`}
                    </span>
                  </div>
                )}

              {/* Quick Crop Facts Grid */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-emerald-700" />
                    Growing Season
                  </div>
                  <div className="mt-1 text-xs font-bold text-slate-900">{scanResult.growing_season}</div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <Sun className="h-3.5 w-3.5 text-amber-600" />
                    Climate & Light
                  </div>
                  <div className="mt-1 text-xs font-bold text-slate-900">{scanResult.ideal_climate}</div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <Droplets className="h-3.5 w-3.5 text-blue-600" />
                    Soil & Water
                  </div>
                  <div className="mt-1 text-xs font-bold text-slate-900">{scanResult.soil_and_water_guide}</div>
                </div>
              </div>

              {/* Infection & Cures */}
              <div
                className={`rounded-xl border p-4 ${
                  isHealthy ? 'border-emerald-200 bg-emerald-50/50' : 'border-rose-200 bg-rose-50/60'
                }`}
              >
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Detected Infection / Stress
                </div>
                <div className="mt-0.5 text-base font-bold text-slate-900">
                  {scanResult.infection_name}
                </div>
                <p className="mt-1 text-xs text-slate-600">{scanResult.confidence_note}</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {scanResult.organic_solutions.length > 0 && (
                  <div className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                      <Leaf className="h-3.5 w-3.5" />
                      Organic & Home Solutions
                    </div>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                      {scanResult.organic_solutions.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {scanResult.chemical_or_expert_treatment.length > 0 && (
                  <div className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-blue-800">
                      <Stethoscope className="h-3.5 w-3.5" />
                      Treatment & KVK Advisory
                    </div>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                      {scanResult.chemical_or_expert_treatment.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {scanResult.preventive_tips.length > 0 && (
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  <span className="font-bold text-slate-800">Prevention: </span>
                  {scanResult.preventive_tips.join(' · ')}
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Leaf className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-900">
                {lang === 'hi' ? 'फोटो अपलोड करने के लिए तैयार' : 'Ready to Identify Any Plant or Crop'}
              </h3>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                {lang === 'hi'
                  ? 'पत्ती या पौधे की साफ फोटो लें — यह मॉडल फसल का नाम, सही मौसम, रोग और इलाज बताएगा।'
                  : 'Capture a clear leaf or whole-plant photo to see crop name, season, soil care, infection diagnosis, and cure steps.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Offline Symptom Fallback Checker */}
      <div className="agri-card">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <form onSubmit={handleSymptomAnalyze} className="flex flex-1 flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <label className="block text-xs font-semibold text-slate-700">
                Offline Backup: Symptom + Soil Card Check
              </label>
              <select
                value={selectedSymptom}
                onChange={(e) => setSelectedSymptom(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium"
              >
                {SYMPTOMS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lang === 'hi' ? s.hi : s.en}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="agri-btn-secondary py-2 text-xs">
              <Stethoscope className="h-3.5 w-3.5" />
              Run Offline Check
            </button>
          </form>

          {symptomResult && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950 md:max-w-md">
              <div className="font-bold">{symptomResult.possibleIssue}</div>
              <div className="mt-0.5 text-[11px]">{symptomResult.actionSteps[0]}</div>
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
          <AlertTriangle className="h-3.5 w-3.5" />
          Advisory tool only — confirm chemical dosages with local Krishi Vigyan Kendra (KVK).
        </div>
      </div>
    </div>
  );
};
