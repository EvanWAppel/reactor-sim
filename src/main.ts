import { mount } from 'svelte';
import './app.css';
import App from './ui/App.svelte';
import { Sim } from './ui/sim.svelte';

mount(App, { target: document.body, props: { sim: new Sim() } });
