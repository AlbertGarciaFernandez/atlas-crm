import type {ReactNode} from 'react';
import {routeHash,type Navigate,type Route} from './route.ts';

export function RouteLink({route,navigate,children,className}:{route:Route;navigate:Navigate;children:ReactNode;className?:string}){
 return <a className={className} href={routeHash(route)} onClick={e=>{
  if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
  e.preventDefault();navigate(route);
 }}>{children}</a>;
}
