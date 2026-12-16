export const SHOT_DURATION=.22;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export function revolverMotion(shot=0,reloadRemaining=0){
 const elapsed=SHOT_DURATION-Math.max(0,shot),kick=shot>0?Math.exp(-elapsed*22)*Math.sin(clamp(elapsed/.055)*Math.PI/2):0;
 const t=reloadRemaining>0?clamp(1-reloadRemaining/1.8):0;
 const open=smooth(.08,.23,t)*(1-smooth(.8,.96,t));
 return {kick,flash:shot>0&&elapsed<.035,open,tilt:reloadRemaining>0?smooth(0,.15,t)*(1-smooth(.84,1,t)):0,
 eject:smooth(.24,.32,t)*(1-smooth(.4,.45,t)),load:smooth(.45,.68,t),loading:reloadRemaining>0&&t>.4&&t<.77,
 hammer:shot>0?smooth(.07,.2,elapsed):reloadRemaining>0?smooth(.9,1,t):1,
 support:reloadRemaining>0?smooth(.08,.22,t)*(1-smooth(.8,1,t)):0};
}
