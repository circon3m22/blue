import '../src/styles.css';
import './lab.css';
import './story.css';
import {prepareTrees} from './firs';

if(location.hash==='#snow')void prepareTrees().then(()=>import('../src/entry'));
else void import('../src/entry');
