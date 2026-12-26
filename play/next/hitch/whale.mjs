// A distant humpback in profile. The upper and lower outlines share
// the same stations so the pleats follow the beating tail stock. Across
// the family the calves have short flippers and a much fuller belly.
export function humpback(tri,calf) {
  const blue=[.009,.087,.19], ink=[.008,.055,.13], sea=[.045,.229,.30];
  const silver=[.21,.52,.56], lip=[.29,.575,.607], pearl=[.33,.69,.65];
  const fair=[.099,.373,.44];
  function fan(root,rim,deep,light) {
    for(let k=1;k<rim.length;k++)tri(root,rim[k-1],rim[k],deep,light,light);
  }
  // Back flipper and the more distant half of the split fluke.
  fan([.172,.028],[[-.216,.112,-.7],[-.086,.152,-.5],[.043,.123,-.17],[.224,.048]],blue,sea);
  fan([-.432,.014],[[-.43,-.008],[-.494,-.066],[-.588,-.093],[-.524,-.04],[-.507,.001]],blue,sea);
  fan([-.432,.014],[[-.515,-.015],[-.598,-.009],[-.639,.028],[-.666,.061],[-.582,.05],[-.471,.041]],blue,ink);
  const stations=[
    [-.519,-.009,.022],[-.458,-.012,.034],[-.396,-.011,.042],[-.334,-.014,.046],
    [-.296,-.023,.041],[-.28,-.031,.039],[-.263,-.044,.039],[-.266,-.052,.04],
    [-.241,-.048,.04],[-.205,-.034,.045],[-.146,-.042,.057],[-.05,-.064,.073],
    [.071,-.077,.086],[.164,-.082,.094],[.237,-.081,.091],[.307,-.075,.086],
    [.398,-.071,.065],[.446,-.059,.053],[.486,-.055,.032],[.51,-.042,.014],
    [.519,-.032,.004],[.523,-.019,-.014],
  ];
  const rows=[[0,fair],[.035,blue],[.42,ink],[.69,blue],[.742,sea],[.805,fair],[.95,sea],[1,blue]];
  let prior;
  for(const [x,upper,low] of stations) {
    const lower=calf ? low*1.21 : low;
    const row=rows.map(([k])=>[x,upper+(lower-upper)*k]);
    if(prior)for(let i=1;i<row.length;i++) {
      const p=rows[i-1][1],q=rows[i][1];
      tri(row[i-1],prior[i-1],prior[i],p,p,q);
      tri(row[i-1],row[i],prior[i],p,q,q);
    }
    prior=row;
  }
  // The jaw turns up towards the blunt end of the rostrum.
  const jaw=[[.216,.012],[.307,.009],[.391,-.002],[.459,-.022],[.517,-.021]];
  for(let i=1;i<jaw.length;i++) {
    const a=jaw[i-1],b=jaw[i];
    const u=[a[0],a[1]+.004],v=[b[0],b[1]+.003];
    tri(a,u,b,sea,silver,fair);tri(u,b,v,silver,fair,fair);
  }
  const folds=[[.215,.084],[.305,.074],[.393,.052],[.446,.036],[.486,.017],[.511,-.004]];
  for(let n=0;n<5;n++)for(let i=1;i<folds.length;i++) {
    const [x,y]=folds[i-1], [u,v]=folds[i],q=n*.006;
    tri([x,y-q],[u,v-.76*q],[u,v-.76*q-.0018],sea,fair,silver);
  }
  tri([.276,.004],[.286,.008],[.28,.013],lip,pearl,fair);
  tri([.276,.007],[.288,.008],[.28,.014],ink);
  const reach=calf ? .76 : 1;
  const edge=[[.227,.037,0],[.179,.083,.18],[.145,.097,.26],[.115,.117,.32],
    [.07,.126,.43],[.049,.14,.51],[.005,.15,.61],[-.009,.16,.68],[-.068,.166,.78],
    [-.077,.17,.85],[-.13,.168,.95],[-.167,.172,1],[-.11,.142,.94],[-.032,.115,.72],
    [.042,.074,.52],[.096,.048,.31],[.145,.035,.16],[.227,.037,0]];
  const roots=edge.map(([x,y,u])=>[.197+(x-.197)*reach,.055+(y-.055)*reach,u]);
  fan([.107,.089,.35],roots,blue,fair);
  for(let i=1;i<=11;i++) {
    const a=roots[i-1],b=roots[i];
    tri(a,b,[b[0]+.017,b[1]-.008,b[2]],fair,lip,silver);
  }
}
