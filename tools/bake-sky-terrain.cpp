// Offline material bake. Run from the project root with libwebp-dev installed:
// c++ -O3 -std=c++17 tools/bake-sky-terrain.cpp -lwebp -o /tmp/terrain && /tmp/terrain
// A repeating linear data texture. R = stone relief, G = turf, B = moisture.
// Every channel wraps separately. No colour conversion or lossy compression.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>
extern "C" size_t WebPEncodeLosslessRGB(const uint8_t*,int,int,int,uint8_t**);
extern "C" void WebPFree(void*);
using namespace std;
constexpr int N=320;
constexpr double tau=6.283185307179586;
int wrap(int i,int n){return (i%n+n)%n;}
double mix(double a,double b,double f){return a+(b-a)*f;}
double smooth(double f){f=clamp(f,0.,1.);return f*f*(3-2*f);}
double noiseValue(int x,int y,int seed){
    uint32_t k=x*0x8da6b343u ^ y*0xd8163841u ^ seed*0xcb1ab31fu;
    k=(k^(k>>16))*0x7feb352du;k=(k^(k>>15))*0x846ca68bu;
    return (k^(k>>16))*0x1p-32;
}
double noise(double u,double v,int n,int seed){
    double x=u*n,y=v*n;
    int i=floor(x),j=floor(y);
    auto at=[&](int a,int b){return noiseValue(wrap(i+a,n),wrap(j+b,n),seed);};
    double s=smooth(x-i);
    return mix(mix(at(0,0),at(1,0),s),mix(at(0,1),at(1,1),s),smooth(y-j))-.5;
}
// Fractures follow the edges between neighbouring blocks. Offset the field
// before sampling so cracks shear and branch along sediment layers.
double joints(double x,double y,int nx,int ny){
    x*=nx;y*=ny;
    double first=10,second=10,face=0;
    for(int a=floor(x)-1;a<=floor(x)+1;a++)for(int b=floor(y)-1;b<=floor(y)+1;b++){
        int i=wrap(a,nx),j=wrap(b,ny);
        double dx=x-a-.12-.76*noiseValue(i,j,27),dy=y-b-.12-.76*noiseValue(i,j,32);
        double d=dx*dx+dy*dy;
        if(d<first){second=first;first=d;face=noiseValue(i,j,67);}
        else second=min(second,d);
    }
    double edge=sqrt(second)-sqrt(first);
    return .16*(face-.5)-.48*(1-smooth(edge/.126))+.091*exp(-800*(edge-.155)*(edge-.155));
}
int main(){
    vector<uint8_t> data(3*N*N);
    vector<double> grass(N*N);
    auto pack=[](double f){return uint8_t(4*round(63*clamp(f,0.,1.)));};
    for(int j=0;j<N;j++)for(int i=0;i<N;i++){
        double u=(i+.5)/N,v=(j+.5)/N;
        double warp=.072*noise(u,v,3,7)+.025*noise(u,v,11,12)+.006*noise(u,v,57,7);
        double x=u+warp,y=v+.5*warp+.023*noise(u,v,5,9)+.003*noise(u,v,86,11);
        double strata=sin(tau*(9*y+x)+1.45*noise(x,y,9,20));
        double rock=.588+.27*noise(x,y,6,6)+.177*noise(x,y,23,9)+.112*noise(u,v,110,17)
             +.063*strata-.103*pow(.5-.5*strata,8)+joints(x,y,4,8)+.24*joints(u+warp,y,12,15);
        double wet=.5+.54*noise(u,v,3,33)+.392*noise(x,y,7,3)+.227*noise(x,y,17,8)
             +.16*noise(u,v,38,13)+.11*noise(u,v,94,5);
        int p=j*N+i;
        data[3*p]=pack(rock);
        data[3*p+2]=pack(wet);
        grass[p]=.477+.31*noise(u,v,6,29)+.245*noise(u,v,17,37)+.214*noise(u,v,45,7);
    }
    // Stroke the turf in small wind-combed groups, wrapping both shadows and tips.
    for(int k=0;k<14500;k++){
        double u=noiseValue(k,0,51),v=noiseValue(k,1,51);
        double a=5*noise(u,v,5,41)+2.2*noiseValue(k,2,51),l=2+7*noiseValue(k,3,51);
        double gain=.13+.29*noiseValue(k,4,51);
        for(int j=0;j<=l;j++){
            double t=j/l,b=a+t*.28;
            int x=wrap(floor(u*N+j*cos(b)),N),y=wrap(floor(v*N+j*sin(b)),N);
            grass[y*N+x]+=gain*(t-.23);
            grass[y*N+wrap(x+1,N)]-=.067*(1-t);
        }
    }
    for(int i=0;i<N*N;i++)data[3*i+1]=pack(grass[i]);
    uint8_t* bytes=nullptr;
    size_t size=WebPEncodeLosslessRGB(data.data(),N,N,3*N,&bytes);
    if(!size)return 1;
    FILE* f=fopen("public/assets/realms/sky-terrain-v1.webp","wb");
    if(!f){WebPFree(bytes);return 1;}
    bool ok=fwrite(bytes,1,size,f)==size;
    WebPFree(bytes);
    return fclose(f)==0 && ok?0:1;
}
