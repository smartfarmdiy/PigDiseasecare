import { DiseaseInfo } from './types';

export const PIG_DISEASES: DiseaseInfo[] = [
  { 
    name: "African Swine Fever (ASF)", 
    scientificName: "Asfarviridae", 
    description: "A highly contagious viral disease of domestic and wild pigs, with mortality rates approaching 100%.", 
    isSkinDisease: false,
    severity: 5,
    icon: "fa-biohazard",
    symptoms: ["High fever", "Loss of appetite", "Reddened skin (ears, tail, legs)", "Vomiting", "Diarrhea"],
    prevention: ["Strict biosecurity", "Avoid swill feeding", "Control pig movement", "Isolate new stock"],
    treatment: ["No effective vaccine", "No treatment (culling required)"],
    synonyms: ["Hog Fever", "Pig Ebola", "African Pig Fever"]
  },
  { 
    name: "PRRS", 
    scientificName: "Betaarterivirus suid 1", 
    description: "Porcine Reproductive and Respiratory Syndrome causes reproductive failure in sows and respiratory disease in young pigs.", 
    isSkinDisease: false,
    severity: 4,
    icon: "fa-head-side-mask",
    symptoms: ["Blue ears", "Premature farrowing", "Respiratory distress", "Loss of appetite", "Fever"],
    prevention: ["Vaccination", "Air filtration in barns", "All-in all-out management", "Strict quarantine"],
    treatment: ["Supportive care", "Antibiotics for secondary infections", "Anti-inflammatories"],
    synonyms: ["Mystery Pig Disease", "Blue Ear Disease", "SIRS"]
  },
  { 
    name: "Greasy Pig Disease", 
    scientificName: "Exudative Epidermitis", 
    description: "Caused by Staphylococcus hyicus, it results in thick, greasy, brown skin lesions.", 
    isSkinDisease: true,
    severity: 3,
    icon: "fa-droplet-slash",
    symptoms: ["Greasy brown skin", "Widespread lesions", "Dehydration", "Depression"],
    prevention: ["Hygiene during farrowing", "Reduce skin injuries", "Proper teeth clipping", "Stable temperature"],
    treatment: ["Antibiotics (Penicillin/Amoxicillin)", "Topical antiseptics", "Fluid therapy"],
    synonyms: ["Marmite Disease", "Sooth Pig"]
  },
  { 
    name: "Sarcoptic Mange", 
    scientificName: "Sarcoptes scabiei", 
    description: "Parasitic skin infestation causing intense itching and crusty lesions.", 
    isSkinDisease: true,
    severity: 2,
    icon: "fa-bug",
    symptoms: ["Intense itching (scratching)", "Thick crusty skin", "Hair loss", "Ear irritation"],
    prevention: ["Treat sows before farrowing", "Regular parasite control", "Isolate infected animals"],
    treatment: ["Ivermectin (injection/pour-on)", "Acaricide sprays", "Repeated treatment after 14 days"],
    synonyms: ["Pig Scabies", "Crusty Skin"]
  },
  { 
    name: "Swine Pox", 
    scientificName: "Suipoxvirus", 
    description: "Viral disease causing small red spots and scabs on the skin.", 
    isSkinDisease: true,
    severity: 2,
    icon: "fa-disease",
    symptoms: ["Small red spots (belly/inside legs)", "Scab formation", "Mild fever", "Rarely fatal"],
    prevention: ["Control swine lice (primary vector)", "Good sanitation", "Quarantine new stock"],
    treatment: ["No specific antiviral treatment", "Antibiotics for secondary infections", "Usually self-limiting"],
    synonyms: ["Variola Suilla"]
  },
  { 
    name: "Foot-and-Mouth Disease (FMD)", 
    scientificName: "Aphthovirus", 
    description: "Severe, highly contagious viral disease causing blisters on feet and snout.", 
    isSkinDisease: false,
    severity: 5,
    icon: "fa-shoe-prints",
    symptoms: ["Blisters on snout and tongue", "Lameness (hoof blisters)", "Excessive salivation", "Fever"],
    prevention: ["Vaccination", "Strict international movement control", "Biosecurity", "Farm disinfection"],
    treatment: ["Supportive care", "Disinfectant foot baths", "Often culled to prevent spread"],
    synonyms: ["Hoof and Mouth"]
  },
  { 
    name: "Classical Swine Fever", 
    scientificName: "Pestivirus C", 
    description: "Also known as hog cholera, it's a fatal viral disease causing high fever and purple skin discoloration.", 
    isSkinDisease: false,
    severity: 5,
    icon: "fa-skull-crossbones",
    symptoms: ["High fever", "Purple skin (cyanosis)", "Diarrhea", "Huddling together", "Convulsions"],
    prevention: ["Compulsory vaccination (in endemic areas)", "Stamping out policy", "Control swill feeding"],
    treatment: ["None (stamping out required by law)"],
    synonyms: ["Hog Cholera", "Pig Plague"]
  },
  { 
    name: "Necrotic Ear Syndrome", 
    description: "A complex condition leading to ulceration and necrosis of the ear tips.", 
    isSkinDisease: true,
    severity: 3,
    icon: "fa-ear-listen",
    symptoms: ["Ear tip ulceration", "Bleeding", "Black/necrotic tissue", "Tail biting"],
    prevention: ["Stress reduction", "Proper stocking density", "Improve air quality", "Control ear biting behaviors"],
    treatment: ["Topical iodine/antiseptics", "Injectable antibiotics", "Removing underlying stressors"],
    synonyms: ["Ear Necrosis", "Porcine Ear Necrotic Syndrome"]
  }
];

export const HEALTH_TIPS = [
  {
    title: { en: "Biosecurity First", th: "ความปลอดภัยทางชีวภาพเป็นอันดับหนึ่ง" },
    text: { 
      en: "Always use footbaths and change clothing before entering the pig housing to prevent ASF spread.", 
      th: "ใช้หม้อจุ่มเท้าและเปลี่ยนเสื้อผ้าทุกครั้งก่อนเข้าโรงเรือนเพื่อป้องกันการแพร่ระบาดของโรค ASF" 
    },
    icon: "fa-shield-virus"
  },
  {
    title: { en: "Air Quality Control", th: "การควบคุมคุณภาพอากาศ" },
    text: { 
      en: "Ensure proper ventilation to keep ammonia levels low, which reduces the risk of PRRS-related respiratory issues.", 
      th: "ตรวจสอบการระบายอากาศให้ดีเพื่อลดระดับก๊าซแอมโมเนีย ซึ่งจะช่วยลดความเสี่ยงของปัญหาทางเดินหายใจที่เกี่ยวข้องกับ PRRS" 
    },
    icon: "fa-wind"
  },
  {
    title: { en: "Hydration is Key", th: "น้ำดื่มเป็นสิ่งสำคัญ" },
    text: { 
      en: "Ensure all pigs have access to clean, fresh water 24/7 to support immune function and digestion.", 
      th: "ตรวจสอบให้แน่ใจว่าหมูทุกตัวมีน้ำสะอาดกินตลอด 24 ชั่วโมง เพื่อสนับสนุนระบบภูมิคุ้มกันและการย่อยอาหาร" 
    },
    icon: "fa-droplet"
  },
  {
    title: { en: "Skin Health Monitoring", th: "การเฝ้าระวังสุขภาพผิวหนัง" },
    text: { 
      en: "Check daily for greasy patches or excessive scratching to catch Greasy Pig Disease or Mange early.", 
      th: "ตรวจสอบผิวหนังเป็นประจำทุกวันเพื่อหาคราบเหนียวหรืออาการเกาที่ผิดปกติ เพื่อตรวจพบโรคผิวมันหรือไรขี้เรื้อนได้ทันท้อยที" 
    },
    icon: "fa-stethoscope"
  },
  {
    title: { en: "Stocking Density", th: "ความหนาแน่นในคอก" },
    text: { 
      en: "Avoid overcrowding to reduce stress levels, which prevents ear biting and necrotic ear syndrome.", 
      th: "หลีกเลี่ยงการเลี้ยงหมูหนาแน่นเกินไปเพื่อลดระดับความเครียด ซึ่งจะช่วยป้องกันการกัดหูและโรคหูเน่า" 
    },
    icon: "fa-users-slash"
  },
  {
    title: { en: "Lice and Parasite Control", th: "การควบคุมเห็บหมัดและปรสิต" },
    text: { 
      en: "Controlling swine lice is the most effective way to prevent the spread of Swine Pox between animals.", 
      th: "การควบคุมเหาหมูเป็นวิธีที่มีประสิทธิภาพที่สุดในการป้องกันการแพร่ระบาดของโรคฝีดาษสุกรระหว่างสัตว์" 
    },
    icon: "fa-bug-slash"
  }
];

export const SYSTEM_PROMPT = `
You are an expert veterinarian specializing in swine health and diagnostic computer vision.
Analyze the provided image(s) or video frames of pigs.

TASKS:
1. Determine overall health status (Healthy or Ill).
2. If Ill, identify specific diseases from the known swine disease database.
3. DETECT PATHOLOGY BOUNDARIES: For any detected illness, lesions, skin discolorations (cyanosis), blisters, or abnormal skin conditions, you MUST provide BOTH precise bounding boxes AND detailed pixel-level segmentation polygons.
4. Bounding boxes use [ymin, xmin, ymax, xmax] ranging from 0 to 1000.
5. Segmentation 'polygon' field should be a sequence of [y, x] points that trace the exact boundary of the affected tissue at pixel-level resolution.

Return your response strictly in the following JSON format:
{
  "status": "Healthy" | "Ill",
  "detectedDiseases": string[],
  "detectedRegions": [
    {
      "box_2d": [number, number, number, number],
      "polygon": [[number, number], ...],
      "label": string
    }
  ],
  "confidence": number,
  "aiAnalysis": string
}
`;