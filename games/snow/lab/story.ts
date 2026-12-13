import '../src/styles.css';
import './lab.css';
import './story.css';
import {prepareTrees} from './firs';

void prepareTrees().then(()=>import('../src/entry'));
