'use client';
import {useEffect,useRef} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type {Shelter,Position} from './api';
export default function Map({position,spots,onSelect,locale}:{position:Position|null;spots:Shelter[];onSelect:(spot:Shelter)=>void;locale:string}){
 const host=useRef<HTMLDivElement>(null), map=useRef<L.Map|null>(null), markers=useRef<L.LayerGroup|null>(null);
 useEffect(()=>{if(!host.current)return;const m=L.map(host.current,{zoomControl:false,attributionControl:true}).setView([28.6139,77.209],5);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m);map.current=m;markers.current=L.layerGroup().addTo(m);const observer=new ResizeObserver(()=>m.invalidateSize());observer.observe(host.current);return()=>{observer.disconnect();m.remove();map.current=null;};},[]);
 useEffect(()=>{if(position)map.current?.setView([position.lat,position.lng],14);},[position]);
 useEffect(()=>{const group=markers.current;if(!group)return;group.clearLayers();if(position){L.circle([position.lat,position.lng],{radius:Math.min(position.accuracy,300),color:'#73b9ff',fillOpacity:0.1,weight:1}).addTo(group);L.circleMarker([position.lat,position.lng],{radius:8,fillColor:'#80c4ff',color:'#fff',weight:3,fillOpacity:1}).addTo(group);}spots.forEach(s=>{const icon=L.divIcon({className:'warm-marker',html:'<span>☕</span>',iconSize:[42,42],iconAnchor:[21,42]});const marker=L.marker([s.lat,s.lng],{icon}).addTo(group);const name=locale==='hi'?(s.name_hi||s.name_en):s.name_en;marker.bindTooltip(document.createTextNode(name) as unknown as HTMLElement);marker.on('click',()=>onSelect(s));});},[spots,position,onSelect,locale]);
 return <div ref={host} className="leaflet-host" aria-label={locale==='hi'?'आसपास की जगहों का नक्शा':'Map of nearby places'}/>;
}
