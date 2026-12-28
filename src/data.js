// Replace this adapter with authenticated storage later; never commit personal records.
const key='athlete-hq-v1';
export function load(){try{return JSON.parse(localStorage.getItem(key))||{checkins:[],workouts:[]}}catch{return {checkins:[],workouts:[]}}}
export function save(data){localStorage.setItem(key,JSON.stringify(data))}
export function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
