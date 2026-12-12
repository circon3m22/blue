#include "scenes.hpp"
#include <mutex>
#include <condition_variable>
// stream RGB24, ordered by frame even when each thread is shooting a different cut
int main(int argc,char**argv){
 if(argc<7){fprintf(stderr,"film [intro|ending] width height fps first count [threads]\n");return 2;}
 bool end=argv[1][0]=='e';
 int w=atoi(argv[2]),h=atoi(argv[3]),fps=atoi(argv[4]),first=atoi(argv[5]),count=atoi(argv[6]);
 int workers=min(count,argc>7?atoi(argv[7]):8);
 if(w%2||h%2||w<32||h<32||workers<1||fps<=0)return 2;
#ifdef _WIN32
 _setmode(_fileno(stdout),_O_BINARY);
#endif
 std::atomic<int> next{first};
 int done=first;std::mutex output;std::condition_variable turn;
 auto start=std::chrono::steady_clock::now();
 auto worker=[&]{
  Film film;Screen screen(w,h);
  for(;;){
   int frame=next++;
   if(frame>=first+count)break;
   film.build(frame/float(fps),end);
   screen.draw(film,film.camera);
   std::unique_lock<std::mutex> lk(output);
   turn.wait(lk,[&]{return done==frame;});
   if(fwrite(screen.bytes.data(),1,w*h*3,stdout)!=size_t(w*h*3))exit(3);
   ++done;
   if((done-first)%96==0||done==first+count){
    double elapsed=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();
    fprintf(stderr,"%d/%d triangles %zu  %.2f sec  %.1f fps\n",done-first,count,film.f.size(),elapsed,(done-first)/elapsed);
   }
   lk.unlock();turn.notify_all();
  }
 };
 vector<std::thread> threads;
 for(int i=0;i<workers;i++)threads.emplace_back(worker);
 for(auto &t:threads)t.join();
}
