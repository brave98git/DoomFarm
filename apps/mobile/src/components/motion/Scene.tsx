import React,{useEffect,useRef,type PropsWithChildren} from 'react';
import {AccessibilityInfo,Animated,Easing} from 'react-native';
export default function Scene({children}:PropsWithChildren){
 const entrance=useRef(new Animated.Value(1)).current;
 useEffect(()=>{let mounted=true; const reset=()=>{entrance.stopAnimation();entrance.setValue(1)};
 const subscription=AccessibilityInfo.addEventListener('reduceMotionChanged',enabled=>{if(enabled)reset()});
 AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{if(!mounted||reduced)return;entrance.setValue(0);Animated.timing(entrance,{toValue:1,duration:260,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start()});
 return()=>{mounted=false;subscription.remove();reset()}},[entrance]);
 return <Animated.View style={{width:'100%',opacity:entrance,transform:[{translateY:entrance.interpolate({inputRange:[0,1],outputRange:[6,0]})}]}}>{children}</Animated.View>
}

