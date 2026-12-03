import React,{useLayoutEffect,useRef,type PropsWithChildren} from 'react';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
export default function Scene({children}:PropsWithChildren){
 const root=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{const node=root.current;if(!node)return;const mm=gsap.matchMedia();
 mm.add('(prefers-reduced-motion: no-preference)',()=>{
 gsap.fromTo(node,{y:7},{y:0,duration:.35,ease:'power3.out',clearProps:'transform'});
 const photo=node.querySelector('[data-testid="hero-image"]');
 const scroller=node.closest('[data-testid="page-scroll"]');
 if(photo&&scroller)gsap.fromTo(photo,{scale:1.01},{scale:1.09,ease:'none',scrollTrigger:{trigger:photo.parentElement,scroller,start:'top top',end:'bottom top',scrub:.45}});
 });return()=>mm.revert()},[]);
 return <div ref={root} style={{width:'100%',minWidth:0}}>{children}</div>
}

