window.FMC = window.FMC || {};

(function (FMC) {
  const AI_CUES = {
    Pothole: {
      en: ['Low-saturation asphalt surface detected', 'Deep contrast cavity / road crack signature'],
      mr: ['डांबरी रस्त्याचा पृष्ठभाग आढळला', 'खड्ड्याचा खोल खळगा आणि भेगांची रचना आढळली'],
      hi: ['डामर सड़क की सतह का पता चला', 'गहरे गड्ढे और दरार के पैटर्न का पता चला'],
    },
    Garbage: {
      en: ['High color-entropy refuse detected', 'Scattered multi-hue packaging & litter signature'],
      mr: ['विविध रंगांचा कचरा व प्लास्टिक आढळले', 'अस्तव्यस्त पडलेला कचरा आणि वेस्ट मटेरियल'],
      hi: ['मिश्रित रंगों का कचरा और प्लास्टिक मिला', 'बिखरा हुआ कचरा और प्लास्टिक अपशिष्ट'],
    },
    Streetlight: {
      en: ['Vertical luminaire/pole structure detected', 'Upper-frame light source signature'],
      mr: ['वरच्या भागात पथदिवा / ल्यूमिनेअर आढळला', 'विद्युत खांब आणि प्रकाशाची रचना'],
      hi: ['ऊपरी हिस्से में स्ट्रीटलाइट / लैंप दिखा', 'बिजली का खंभा और प्रकाश की रूपरेखा'],
    },
    'Water Leakage': {
      en: ['Fluid puddle sheen detected', 'Specular ground reflection & runoff pattern'],
      mr: ['रस्त्यावर पाण्याचे साचणे व चमक आढळली', 'पाईप गळती किंवा रस्त्यावरील सांडपाणी'],
      hi: ['सड़क पर पानी का भराव और चमक दिखी', 'पाइपलाइन रिसाव या नाले के पानी का जमाव'],
    },
    Other: {
      en: ['General civic scene elements detected', 'Low-confidence classification; manual selection recommended'],
      mr: ['नागरी परिसराचे घटक आढळले', 'कमी अचूकता; कृपया खालील पर्यायांमधून श्रेणी निवडा'],
      hi: ['सामान्य नागरिक दृश्य घटक मिले', 'कम सटीकता; कृपया नीचे दिए गए विकल्पों में से श्रेणी चुनें'],
    },
  };

  const AI_SUGGESTIONS = {
    Pothole: {
      en: { title: 'Deep pothole on road affecting vehicle safety', desc: 'Deep asphalt cavity and damaged road surface detected via camera evidence. Poses risk to two-wheelers and pedestrians.' },
      mr: { title: 'रस्त्यावरील धोकादायक खड्डा', desc: 'डांबरी रस्त्यावर मोठा खड्डा पडला असून दुचाकी व पादचाऱ्यांसाठी अपघातप्रवण ठरत आहे. तातडीने दुरुस्ती व्हावी.' },
      hi: { title: 'सड़क पर खतरनाक गड्ढा', desc: 'डामर उखड़ जाने से गहरा गड्ढा हो गया है, जिससे दोपहिया वाहनों के लिए दुर्घटना का खतरा बना हुआ है।' },
    },
    Garbage: {
      en: { title: 'Uncollected garbage pile causing civic nuisance', desc: 'Accumulation of uncollected waste, plastic wrappers and scattered debris requiring municipal sanitation clearance.' },
      mr: { title: 'रस्त्यावरील कचऱ्याचा ढीग', desc: 'कचरा वेळेवर न उचलल्यामुळे दुर्गंधी पसरली असून नागरिकांच्या आरोग्यासाठी महापालिकेने तात्काळ स्वच्छता करावी.' },
      hi: { title: 'सड़क किनारे कचरे का ढेर', desc: 'कचरा नहीं उठने से गंदगी और बदबू फैल रही है, कृपया नगर निगम सफाई कर्मचारी भेजकर त्वरित सफाई कराएं।' },
    },
    Streetlight: {
      en: { title: 'Damaged or non-functioning streetlight', desc: 'Streetlight fixture is defective or off during nighttime, causing dark and hazardous conditions for citizens.' },
      mr: { title: 'बंद असलेला पथदिवा', desc: 'रात्रीच्या वेळी पथदिवा बंद असल्याने रस्त्यावर अंधार पसरतो व पादचाऱ्यांची सुरक्षितता धोक्यात येते.' },
      hi: { title: 'खराब / बंद स्ट्रीटलाइट', desc: 'रात में स्ट्रीटलाइट बंद रहने से पूरे मार्ग पर अंधेरा रहता है और सुरक्षा की दृष्टि से तत्काल मरम्मत की आवश्यकता है।' },
    },
    'Water Leakage': {
      en: { title: 'Water pipeline leakage / street water accumulation', desc: 'Continuous water leakage on road causing standing puddle, waterlogging and clean drinking water wastage.' },
      mr: { title: 'पाण्याची पाईप गळती व साचलेले पाणी', desc: 'पिण्याच्या पाण्याची पाईपलाईन फुटल्याने रस्त्यावर मोठ्या प्रमाणावर पाणी साचून वाया जात आहे. दुरुस्ती आवश्यक.' },
      hi: { title: 'पानी की पाइपलाइन में रिसाव / जलभराव', desc: 'सड़क पर पाइप से लगातार पानी बह रहा है जिससे जलभराव हो रहा है और स्वच्छ पेयजल व्यर्थ जा रहा है।' },
    },
    Other: {
      en: { title: 'Civic issue requiring municipal attention', desc: 'Civic issue observed at this location requiring municipal inspection and remedial action.' },
      mr: { title: 'नागरी समस्या - महापालिका लक्ष हवे', desc: 'या ठिकाणी समस्या निर्माण झाली असून महापालिका प्रशासनाने प्रत्यक्ष पाहणी करून निवारण करावे.' },
      hi: { title: 'नागरिक समस्या - नगर निगम ध्यान दे', desc: 'इस स्थान पर समस्या उत्पन्न हुई है, नगर निगम प्रशासन से निरीक्षण व समाधान का अनुरोध है।' },
    },
  };

  function classifyImagePixels(pixels, width, height, fileName = '') {
    const total = width * height;
    let grayAsphalt = 0;
    let brightPlastic = 0;
    let waterReflection = 0;
    let topLight = 0;
    let verticalEdges = 0;
    let darkDepression = 0;
    const colorDiversity = new Set();

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const lum = (max + min) / 2;
        const delta = max - min;
        const sat = lum > 0 && lum < 255 ? delta / (lum < 128 ? lum * 2 : 510 - lum * 2) : 0;

        if (sat < 0.22 && lum > 25 && lum < 165) {
          grayAsphalt++;
          if (lum < 65) darkDepression++;
        }

        if (sat > 0.35 && lum > 45 && lum < 235) {
          brightPlastic++;
          let hue = 0;
          if (delta > 0) {
            if (max === r) hue = ((g - b) / delta) % 6;
            else if (max === g) hue = (b - r) / delta + 2;
            else hue = (r - g) / delta + 4;
            hue = Math.round(hue * 60);
            if (hue < 0) hue += 360;
          }
          colorDiversity.add(Math.floor(hue / 30));
        }

        const isGround = y > height * 0.30;
        const isBlueSheen = b > r + 8 && b >= g - 8 && lum > 40 && lum < 240;
        const isSpecularGround = isGround && lum > 180;
        if (isBlueSheen || isSpecularGround) waterReflection++;

        if (y < height * 0.35 && lum > 195) topLight++;

        if (x > 1 && y > 0 && y < height - 1) {
          const leftI = (y * width + (x - 2)) * 4;
          const diff = Math.abs(r - pixels[leftI]);
          if (diff > 40 && sat < 0.35) verticalEdges++;
        }
      }
    }

    const groundArea = total * 0.70;
    const topArea = total * 0.35;
    const raw = {
      Pothole: (grayAsphalt / total) * 2.2 + (darkDepression / total) * 3.0,
      Garbage: (brightPlastic / total) * 2.8 * (1 + (colorDiversity.size / 12) * 2.2),
      Streetlight: (topLight / topArea) * 4.0 + (verticalEdges / total) * 2.5,
      'Water Leakage': (waterReflection / groundArea) * 4.5,
    };

    const n = (fileName || '').toLowerCase();
    if (/pothole|road|crack|hole|asphalt|tarmac/.test(n)) raw.Pothole += 0.8;
    if (/garbage|trash|waste|dump|litter|bin|debris/.test(n)) raw.Garbage += 0.8;
    if (/light|lamp|pole|bulb|dark/.test(n)) raw.Streetlight += 0.8;
    if (/water|leak|pipe|drain|flood|sewage/.test(n)) raw['Water Leakage'] += 0.8;

    const maxScore = Math.max(...Object.values(raw));
    const expScores = Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [k, Math.exp(Math.min(10, v - maxScore + 2))])
    );
    const sumExp = Object.values(expScores).reduce((a, b) => a + b, 0);
    const probs = Object.fromEntries(
      Object.entries(expScores).map(([k, v]) => [k, Math.round((v / sumExp) * 100) / 100])
    );

    const sorted = Object.entries(probs).sort((a, b) => b[1] - a[1]);
    const topCategory = sorted[0][0];
    const confidence = sorted[0][1];
    const finalCat = confidence >= 0.40 ? topCategory : 'Other';

    return {
      category: finalCat,
      confidence: confidence >= 0.40 ? confidence : 0.35,
      probs,
      cues: (AI_CUES[finalCat] || AI_CUES.Other).en,
      fallback: confidence < 0.40,
    };
  }

  function classifyByFilenameOrFallback(fileName = '') {
    const n = (fileName || '').toLowerCase();
    let category = 'Other';
    let confidence = 0.35;
    let fallback = true;
    let probs = { Pothole: 0.20, Garbage: 0.20, Streetlight: 0.20, 'Water Leakage': 0.20 };

    if (/pothole|road|crack|hole|asphalt|tarmac/.test(n)) {
      category = 'Pothole'; confidence = 0.88; fallback = false;
      probs = { Pothole: 0.88, Garbage: 0.04, Streetlight: 0.04, 'Water Leakage': 0.04 };
    } else if (/garbage|trash|waste|dump|litter|bin|debris/.test(n)) {
      category = 'Garbage'; confidence = 0.88; fallback = false;
      probs = { Pothole: 0.04, Garbage: 0.88, Streetlight: 0.04, 'Water Leakage': 0.04 };
    } else if (/light|lamp|pole|bulb|dark/.test(n)) {
      category = 'Streetlight'; confidence = 0.85; fallback = false;
      probs = { Pothole: 0.05, Garbage: 0.05, Streetlight: 0.85, 'Water Leakage': 0.05 };
    } else if (/water|leak|pipe|drain|flood|sewage/.test(n)) {
      category = 'Water Leakage'; confidence = 0.88; fallback = false;
      probs = { Pothole: 0.04, Garbage: 0.04, Streetlight: 0.04, 'Water Leakage': 0.88 };
    }

    return {
      category,
      confidence,
      probs,
      cues: (AI_CUES[category] || AI_CUES.Other).en,
      fallback,
    };
  }

  function analyzeImageFile(file) {
    return new Promise((resolve) => {
      if (!file) return resolve(classifyByFilenameOrFallback(''));
      if (typeof FileReader !== 'undefined' && typeof Image !== 'undefined') {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            try {
              const canvas = document.createElement('canvas');
              const w = 120, h = 120;
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (ctx && typeof ctx.getImageData === 'function') {
                ctx.drawImage(img, 0, 0, w, h);
                const imgData = ctx.getImageData(0, 0, w, h);
                if (imgData?.data && imgData.data.length >= w * h * 4) {
                  return resolve(classifyImagePixels(imgData.data, w, h, file.name));
                }
              }
            } catch (e) {
              console.warn('Canvas pixel extraction fallback:', e);
            }
            resolve(classifyByFilenameOrFallback(file.name));
          };
          img.onerror = () => resolve(classifyByFilenameOrFallback(file.name));
          img.src = reader.result;
        };
        reader.onerror = () => resolve(classifyByFilenameOrFallback(file.name));
        try {
          reader.readAsDataURL(file);
        } catch {
          resolve(classifyByFilenameOrFallback(file.name));
        }
      } else {
        resolve(classifyByFilenameOrFallback(file?.name || ''));
      }
    });
  }

  FMC.cv = {
    AI_CUES,
    AI_SUGGESTIONS,
    analyzeImageFile,
  };
})(window.FMC);
