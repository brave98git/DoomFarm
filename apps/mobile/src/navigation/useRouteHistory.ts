import {useCallback,useEffect,useRef,useState} from 'react';
import {BackHandler,Platform} from 'react-native';
import type {Route} from '@doomfarm/domain/types';
export const paths:Record<Route,string>={
 Dashboard:'/',Farmers:'/farmers','Farm & crops':'/crops',Equipment:'/equipment','Rental marketplace':'/rentals',Bookings:'/bookings','Government schemes':'/schemes',Reports:'/reports',Transactions:'/transactions',Notifications:'/notifications',Profile:'/profile','Admin panel':'/admin','Help & support':'/help',Login:'/login',Register:'/register'
};
function initialRoute():Route{
 if(Platform.OS!=='web')return 'Dashboard';
 const path=window.location.hash.slice(1)||'/';
 return (Object.keys(paths) as Route[]).find(route=>paths[route]===path)||'Dashboard';
}
export function useRouteHistory(closeTransient:()=>boolean){
 const [page,setPage]=useState<Route>(initialRoute);
 const stack=useRef<Route[]>([page]);const close=useRef(closeTransient);close.current=closeTransient;
 const go=useCallback((route:Route,reset=false)=>{
 if(reset)stack.current=[route];else if(stack.current.at(-1)!==route)stack.current.push(route);
 if(Platform.OS==='web'&&window.location.hash.slice(1)!==paths[route]){
 const address='#'+paths[route];if(reset)window.history.replaceState(null,'',address);else window.history.pushState(null,'',address)}
 setPage(route)
 },[]);
 useEffect(()=>{if(Platform.OS==='web'){
 const restore=()=>{close.current();setPage(initialRoute())};
 window.addEventListener('popstate',restore);window.addEventListener('hashchange',restore);
 return()=>{window.removeEventListener('popstate',restore);window.removeEventListener('hashchange',restore)}}
 const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(close.current())return true;if(stack.current.length<=1)return false;stack.current.pop();setPage(stack.current[stack.current.length-1]);return true});return()=>sub.remove()
 },[]);return {page,navigate:go}
}

