// The sea has two banks of flowing silk. Each bank branches and folds in
// depth. A phrase draws the banks together, then the stroke travels out
// along the folds. Their new height stays until the music changes again.
(function(root){
  const limit=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{const v=limit(x);return v*v*(3-2*v);};

  // Material coordinates stay with the current as the swimmer overtakes it.
  // The seed changes the branching, handedness and winding independently.
  function currentShape(id){
    let n=2166136261;
    for(let i=0;i<id.length;i++)n=Math.imul(n^id.charCodeAt(i),16777619);
    const roll=()=>{
      n=Math.imul(n^(n>>>16),0x7feb352d);
      n=Math.imul(n^(n>>>15),0x846ca68b);
      return ((n^(n>>>16))>>>0)/4294967296;
    };
    return {branches:1+Math.floor(roll()*3),wind:(roll()-.5)*2,arch:roll(),tilt:(roll()-.5)*1.1};
  }

  function createTides(THREE,batch,field){
    const pose=new THREE.Vector4(), strike=new THREE.Vector4(), tint=new THREE.Vector4();
    const shape=new THREE.Vector3(), target=new THREE.Vector3(), drift=new THREE.Vector4();
    const axis=new THREE.Matrix3(), rotation=new THREE.Matrix4(), heading=new THREE.Quaternion(), wanted=new THREE.Quaternion();
    const zero=new THREE.Vector3(), up=new THREE.Vector3(0,1,0);
    Object.assign(field,{tidePose:{value:pose},tideStrike:{value:strike},tideForm:{value:shape},
      tideTint:{value:tint},tideDrift:{value:drift},tideAxis:{value:axis}});
    const silks=batch(new THREE.PlaneGeometry(1,1,96,8),12,`
      float side=mod(i,2.)*2.-1., rank=floor(i*.5);
      float lane=rank/5., thread=v*2.-1.;
      float pull=tidePose.x, strength=tidePose.y, age=tidePose.z, height=tidePose.w;
      float distanceRun=tideStrike.x, noteAge=tideStrike.y, note=tideStrike.z, pulse=tideStrike.w;
      float full=tideTint.x, warmth=tideTint.z;
      float wind=tideForm.x, arch=tideForm.y, tilt=tideForm.z;
      // The whole bank bends, but its two edges meet the front at different times.
      float z=82.*u-16.;
      float streamAt=z+distanceRun;
      float branch=mod(rank,2.)*tideDrift.z+mod(rank,3.)*tideDrift.w;
      float flow=z*(.068+.027*arch)+tideDrift.x+side*.73;
      float ruffle=sin(flow*1.43+1.8*lane+side*.7);
      float azimuth=tilt+.20*sin(flow*.91)+wind*.054*z+tideDrift.y;
      azimuth+=side*(.08+height*.85+.27*ruffle+branch*.41+.18*lane);
      float focus=exp(-.0018*(z-8.)*(z-8.));
      float arrive=age-abs(z-5.)*.032-.09*lane;
      float unfurl=strength*smoothstep(0.,.42,arrive)*(1.-smoothstep(.42,3.9,arrive));
      float edge=strength*exp(-8.*abs(arrive-.16));
      float echo=note*exp(-12.*abs(noteAge-.034*abs(z)-lane*.09));
      float stretch=1.+.18*arch+.09*lane+.14*sin(flow*.84+2.3*lane);
      float radius=(7.2+.165*z+1.65*branch+2.4*lane)*(stretch+.12*ruffle);
      radius*=1.-.76*pull*focus;
      radius+=unfurl*(7.+5.*height)+echo*.77+.56*pulse;
      float breadth=(1.52+1.01*arch+.58*lane)*(1.+.32*ruffle)*(.78+.33*unfurl)*(1.-.42*pull*focus);
      azimuth+=side*(.23*pull*focus-.68*unfurl+thread*.046);
      // A half twist turns the thin edge toward the viewer. The cross
      // section stays curved even at the fold, seen from either side.
      float twist=flow*.86+side*1.1+branch+.65*ruffle+.54*thread;
      vec2 xy=spin(azimuth)*vec2(side*(radius+thread*breadth*cos(twist)),thread*breadth*sin(twist));
      xy.y+=(height-.5)*8.+2.4+z*.14+2.2*sin(flow*.76+branch*.91);
      xy.x+=1.24*sin(flow*.73+lane*3.);
      z+=thread*breadth*.43+.6*sin(flow*1.3);
      p=swimmer+tideAxis*vec3(xy,-z);
      float veil=smoothstep(-16.,-4.,z)*(1.-smoothstep(38.,65.,z));
      float gap=smoothstep(1.65,3.7,length(xy-vec2(0.,z*.14)));
      float opening=.16+.13*full+.30*pull+.18*unfurl;
      glow=veil*gap*tideTint.w*(opening+.29*edge+.33*echo+.13*pulse)/(1.+rank*.28);
      key=warmth*.52+.22*lane+.18*side+.16*ruffle+.47*edge;
      st=vec2(streamAt+.94*glide+rank*6.,thread);
    `,`
      float s=v+.034*sin(u*.83+v*5.)+.014*cos(u*1.8+v*7.);
      float crossLight=pow(.5+.5*sin(u*.47+v*7.),4.);
      float rib=pow(.5+.5*cos(28.*s+sin(u*.96)),9.);
      float fringe=pow(abs(v),8.);
      float seam=exp(-abs(s)*19.);
      float beading=pow(.5+.5*sin(4.*u+3.*v),14.);
      float filaments=pow(.5+.5*cos(s*81.+u*.66),6.);
      float grain=1.-smoothstep(.06,.20,fwidth(s));
      float lace=grain*(.54*rib+.24*filaments+.46*seam);
      float lit=.11+.06*crossLight+.79*lace+fringe*.52;
      vec3 ice=mix(vec3(.032,.18,.84),vec3(.19,1.03,.87),smoothstep(.01,.6,key));
      vec3 silk=mix(ice,vec3(1.24,.35,.17),smoothstep(.47,.93,key));
      col=silk*lit+vec3(1.34,1.02,.63)*(.19*fringe+(.42+1.86*beading)*seam+.42*lace*crossLight);
      alpha=glow*(1.-smoothstep(.91,1.,abs(v)));
    `,false,false,`
      uniform vec4 tidePose,tideStrike,tideDrift,tideTint;
      uniform vec3 tideForm;
      uniform mat3 tideAxis;
    `);
    silks.name="tide silks";
    silks.visible=false;
    let recording, form, shown=0, lastDistance=0, lastGlide=0;
    function update(music,dt,tier,velocity,distance){
      if(music.reduced){shown=0;silks.visible=false;return;}
      if(!dt)return;
      const d=music.drives, arrival=d?.["water.arrival"], range=d?.["water.register"];
      const present=music.playing && range?.source!=null;
      const first=!silks.visible;
      shown+=((present?1:0)-shown)*(-Math.expm1(-dt*(present?2.6:4)));
      silks.visible=shown>.001;
      if(!silks.visible)return;
      silks.geometry.instanceCount=tier>=2?12:tier===1?8:6;
      if(velocity.lengthSq()>.25){
        rotation.lookAt(zero,velocity,up);
        wanted.setFromRotationMatrix(rotation);
        heading.slerp(wanted,-Math.expm1(-dt*2));
      }
      axis.setFromMatrix4(rotation.makeRotationFromQuaternion(heading));
      if(present){
        if(recording!==music.recording||!form){
          recording=music.recording;
          form=currentShape(recording??"");
          target.set(form.wind,form.arch,form.tilt);
        }
        const line=d["soloist.arrive"], draw=d["water.draw"]?.value??0;
        const fullness=d["company.presence"]?.value??1;
        pose.set(draw,arrival?.strength??0,Math.min(10,(arrival?.since??Infinity)/1000),range.value);
        strike.set(distance,Math.min(5,(line?.since??Infinity)/1000),line?.strength??0,d["company.heartbeat"]?.value??0);
        tint.set(fullness,d["company.drive"]?.value??.5,d["company.tone"]?.value??.5,1);
      }
      // A different wind bends only the water we cross from now on. If we
      // applied it to total distance a song change could spin a long voyage
      // through dozens of turns. Blend the branches, never the modulus.
      const glide=field.glide.value, k=first?1:-Math.expm1(-dt*1.65);
      shape.lerp(target,k);
      drift.z+=((form.branches===2?1:0)-drift.z)*k;
      drift.w+=((form.branches===3?1:0)-drift.w)*k;
      if(first){lastDistance=lastGlide=drift.x=drift.y=0;}
      const run=distance-lastDistance, stroke=glide-lastGlide;
      // All the coefficients of flow in the shader are whole hundredths.
      drift.x=(drift.x+run*(.068+.027*shape.y)+(.12+.22*tint.y)*stroke)%(200*Math.PI);
      drift.y=(drift.y+shape.x*(.054*run+.13*stroke))%(2*Math.PI);
      lastDistance=distance;
      lastGlide=glide;
      tint.w=shown*smooth(tint.x*32);
    }
    return update;
  }
  root.createTides=createTides;
  root.currentShape=currentShape;
})(window);
