// Offline volume bake for Sky Kingdom. From the repository root with libwebp-dev:
// c++ -O3 -fopenmp tools/bake-sky-kingdom.cpp -lwebp -o /tmp/sky && /tmp/sky
// Linear data, not albedo. R = integrated sunlight, G = coverage, B = depth.
// The volume and the lighting wrap along X, so wind can run indefinitely.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>
extern "C" size_t WebPEncodeLosslessRGB(const uint8_t*,int,int,int,uint8_t**);
extern "C" void WebPFree(void*);
using namespace std;
constexpr int W=2048,H=896,D=288,S=W/2,R=H/2;
constexpr float dz=6.f/D;
float mix(float a,float b,float f){return a+f*(b-a);}
float sat(float x){return clamp(x,0.f,1.f);}
float smooth(float x){return x*x*(3-2*x);}
float gridValue(int x,int y,int z){
    uint32_t h=x*0x8da6b343u ^ y*0xd8163841u ^ z*0xcb1ab31fu;
    h=(h^(h>>16))*0x7feb352du; h=(h^(h>>15))*0x846ca68bu;
    return (h^(h>>16))*0x1p-32f;
}
float noise(float x,float y,float z,int period){
    x*=period/8.f; y*=period/8.f; z*=period/8.f;
    int i=floorf(x),j=floorf(y),k=floorf(z);
    float a=smooth(x-i),b=smooth(y-j),c=smooth(z-k);
    auto line=[&](int v,int w){return mix(gridValue((i+period)%period,v,w),gridValue((i+1+period)%period,v,w),a);};
    auto plane=[&](int w){return mix(line(j,w),line(j+1,w),b);};
    return mix(plane(k),plane(k+1),c);
}
// Rounded clumps within the larger layer, tileable across the seam.
float billow(float x,float y,float z,int count) {
    float s=count/8.f;
    x*=s;y*=s;z*=s;
    int ix=floorf(x),iy=floorf(y),iz=floorf(z);
    float d=1.4f;
    for(int k=iz-1;k<=iz+1;k++)for(int j=iy-1;j<=iy+1;j++)for(int i=ix-1;i<=ix+1;i++){
        int w=(i+count)%count;
        float dx=x-i-.2f-.6f*gridValue(w,j,k);
        float dy=y-j-.2f-.6f*gridValue(w,j+12,k);
        float dz=z-k-.2f-.6f*gridValue(w,j,k+12);
        d=min(d,dx*dx+dy*dy+dz*dz);
    }
    return .48f-sqrtf(d);
}
float cloud(float x,float y,float z){
    // A tilted sea of cumulus towers viewed from above.
    float h=y-.32f*z;
    float hills=noise(x+1.7f,3.2f,z,4);
    float mass=.53f-h+1.28f*(hills-.46f);
    if(mass>1.1f||mass< -1.15f)return sat(mass);
    float warp=noise(x,1.7f*h,z,11)-.5f;
    x+=.23f*warp;
    h+=.24f*warp;
    z+=.29f*warp;
    float r=mass+.91f*(noise(x,h,z,7)-.5f)+.48f*(noise(x+1,h,z,15)-.5f);
    if(r<-.43f || r>.51f)return sat(6*r);
    r+=.42f*billow(x,h,z,15)+.19f*billow(x,h,z,36);
    for(int i=0;i<4;i++){
        float n=noise(x+1.72f*i,h,z,31<<i);
        r+=.16f*(n-.48f)/(1<<i);
    }
    return smooth(sat(.40f+8*r));
}
int main(){
    vector<float> density(S*R*D), light(density.size());
    auto at=[](int i,int j,int k){return ((j*D+k)*S+(i+S)%S);};
    #pragma omp parallel for schedule(dynamic)
    for(int j=0;j<R;j++)for(int k=0;k<D;k++)for(int i=0;i<S;i++)
        density[at(i,j,k)]=cloud(8.f*i/S,8.f*j/S,k*dz)*smooth(sat(k/24.f))*smooth(sat((D-1-k)/16.f));
    for(int j=R-2;j>=0;j--)for(int k=0;k<D-1;k++)for(int i=0;i<S;i++){
        auto shade=[&](int z){
            return mix(light[at(i,j+1,z)],light[at(i-1,j+1,z)],.68f);
        };
        light[at(i,j,k)]=mix(shade(k),shade(k+1),.05f)+.0096f*density[at(i,j,k)];
    }
    vector<uint8_t> map(W*H*3);
    #pragma omp parallel for schedule(dynamic)
    for(int y=0;y<H;y++)for(int x=0;x<W;x++){
        float a=0,r=0,b=0;
        int i=x/2,j=y/2,j1=min(R-1,j+1);
        float t=(x%2)*.5f,u=(y%2)*.5f;
        for(int k=0;k<D && a<.999f;k++){
            if(!density[at(i,j,k)]&&!density[at(i+1,j,k)]&&!density[at(i,j1,k)]&&!density[at(i+1,j1,k)])continue;
            auto sample=[&](const vector<float>& f){
                auto row=[&](int v){return mix(f[at(i,v,k)],f[at(i+1,v,k)],t);};
                return mix(row(j),row(j1),u);
            };
            float d=sample(density);
            if(d<.002f)continue;
            float grain=(noise(x/256.f,y/256.f,k*dz,230)-.5f)*.042f;
            float depth=max(0.f,sample(light)+grain*d);
            float p=(1-a)*(1-expf(-dz*14*sat(d+grain*2)));
            r+=p*(.48f*expf(-depth*5.2f)+.52f*expf(-depth*1.22f));
            b+=p*k/D;
            a+=p;
        }
        auto pixel=&map[((H-y-1)*W+x)*3];
        pixel[0]=roundf(255*sat(r));pixel[1]=roundf(255*sat(a));pixel[2]=roundf(255*sat(b));
    }
    uint8_t* out=nullptr;
    auto size=WebPEncodeLosslessRGB(map.data(),W,H,W*3,&out);
    FILE* file=fopen("public/assets/realms/sky-light-v1.webp","wb");
    if(!file||!size||fwrite(out,1,size,file)!=size)return 1;
    WebPFree(out);
    return fclose(file);
}
