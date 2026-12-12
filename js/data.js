// Synthetic data only. None of these people exist.
window.SEED = {
  asha: { name: 'Sabita Pradhan', village: 'Balianta', block: 'Balianta block, Khordha', id: 'ASHA-KHD-0417' },
  anm: { name: 'Meena Sahoo', title: 'ANM, Balianta sub-centre' },
  doctor: { name: 'Dr. R. Mohanty', title: 'Medical Officer, PHC Balianta' },
  women: [
    { id: 'w1', first: 'Sunita', alt: ['सुनीता'], name: 'Sunita Devi', nameHi: 'सुनीता देवी', age: 24, husband: 'Ramesh', month: 7, abha: '91-4417-2290-0013', rch: 'RCH-2109-0381', lastVisit: '14 Nov', due: true },
    { id: 'w2', first: 'Rekha', alt: ['रेखा'], name: 'Rekha Behera', nameHi: 'रेखा बेहरा', age: 21, husband: 'Sanjay', month: 4, abha: '91-6620-1184-0071', rch: 'RCH-2109-0412', lastVisit: '20 Nov', due: true },
    { id: 'w3', first: 'Puja', alt: ['पूजा'], name: 'Puja Nayak', nameHi: 'पूजा नायक', age: 28, husband: 'Bikash', month: 8, abha: '91-3082-7741-0044', rch: 'RCH-2109-0350', lastVisit: '9 Nov', due: true },
    { id: 'w4', first: 'Anita', alt: ['अनीता', 'अनिता'], name: 'Anita Das', nameHi: 'अनीता दास', age: 31, husband: 'Pradeep', month: 6, abha: '91-5539-0028-0019', rch: 'RCH-2109-0397', lastVisit: '18 Nov', due: true },
    { id: 'w5', first: 'Manju', alt: ['मंजू'], name: 'Manju Sahu', nameHi: 'मंजू साहू', age: 19, husband: 'Deepak', month: 2, abha: null, rch: 'RCH-2109-0455', lastVisit: '—', due: false },
  ],
  samples: [
    { label: 'Sunita: high BP + headache', for: 'w1', text: 'Sunita Devi, saatvaan mahina. BP 140 by 90. Pair mein soojan hai, kal se sar dard bol rahi hai. Wajan 58 kilo.' },
    { label: 'Rekha: routine, all fine', for: 'w2', text: 'Rekha, chautha mahina. BP 110 by 70, wajan 49 kilo, Hb 10.5. Iron ki goli de di. Koi dikkat nahi hai.' },
    { label: 'Puja: weight missing', for: 'w3', text: 'Puja aathvaan mahina, BP 120 by 80. Bol rahi hai bachcha kam hil raha hai do din se.' },
    { label: 'Anita: Hindi script, low Hb', for: 'w4', text: 'अनीता, छठा महीना, बीपी 118 बाय 76, वजन 61 किलो, खून 6.8' },
    { label: 'Misheard BP', for: 'w2', text: 'Rekha chautha mahina, BP 14 by 90, wajan 50 kilo, koi dikkat nahi.' },
  ],
  incentivePerVisit: 100, // illustrative only, not the real NHM rate
};
